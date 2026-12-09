import { useCallback, useEffect, useState, type FocusEvent, type FormEvent } from 'react';
import { useBlocker } from 'react-router';
import { api, unwrap } from '../../../api/client';
import { useQuery, useSubmit } from '../../../api/hooks';
import { t } from '../../../i18n';
import { plural } from '../../../site/plural';
import { Button } from '../../../ui/Button';
import { LcdLoader } from '../../../ui/LcdLogo';
import { useToast } from '../../../ui/Toast';
import { useCanEdit } from '../common';
import { GridFilters } from './GridFilters';
import { filterGrid, modelCount, NO_FILTER, serviceChoices, type GridFilter } from './gridFilter';
import { GridTable } from './GridTable';
import {
  badCells,
  changedCount,
  keepDrafts,
  updateOf,
  withDraft,
  type BrandPriceGrid,
  type Drafts,
  type GridCell,
  type GridModel,
} from './gridModel';
import './grid.css';

const EMPTY: Drafts = new Map();

interface GridState {
  seen?: BrandPriceGrid;
  base?: BrandPriceGrid;
  drafts: Drafts;
}

function loadGrid(id: string, signal: AbortSignal) {
  return unwrap(api.GET('/api/v1/admin/brands/{id}/prices', { params: { path: { id } }, signal }));
}

/** Unsaved prices: the browser asks before closing the tab, the admin asks before leaving the page. */
function useLeaveGuard(dirty: boolean) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    return (
      dirty &&
      currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search
    );
  });
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(t('admin.prices.grid.leave'))) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

interface BarProps {
  grid: BrandPriceGrid;
  drafts: Drafts;
  busy: boolean;
  stale: boolean;
  onRefresh: () => void;
}

function SaveBar({ grid, drafts, busy, stale, onRefresh }: BarProps) {
  const changed = changedCount(grid, drafts);
  const bad = badCells(grid, drafts);
  return (
    <>
      {bad.length > 0 && (
        <ul className="adm-grid__errors" role="alert">
          {bad.map(({ model, cell }) => (
            <li key={`${model.id}:${cell.serviceId}`} className="field__error">
              {t('admin.prices.grid.badCell', { model: model.name, service: serviceName(grid, cell) })}
            </li>
          ))}
        </ul>
      )}
      {stale && (
        <div className="adm-note adm-note--alert" role="alert">
          <span>{t('admin.prices.grid.staleText')}</span>
          <Button variant="dark" onClick={onRefresh}>
            {t('admin.prices.refresh')}
          </Button>
        </div>
      )}
      <div className="adm-savebar">
        <Button type="submit" busy={busy} disabled={changed === 0 || bad.length > 0}>
          {t('admin.prices.saveAll')}
        </Button>
        {changed > 0 && <span className="muted">{plural('admin.prices.grid.changed', changed)}</span>}
      </div>
    </>
  );
}

/** The model of the price cell [node] is, if it is one. */
function modelOf(node: EventTarget | null): string | null {
  if (!(node instanceof HTMLInputElement)) return null;
  return node.dataset.model ?? null;
}

/**
 * The model whose cell has the focus: the filter keeps it on screen while the price in it is typed.
 * On leaving a cell the next focused element is already known, so the row never blinks out between cells.
 */
function useFocusedModel() {
  const [focused, setFocused] = useState<string | null>(null);
  const onFocus = (event: FocusEvent) => setFocused(modelOf(event.target));
  const onBlur = (event: FocusEvent) => setFocused(modelOf(event.relatedTarget));
  return { focused, onFocus, onBlur };
}

function serviceName(grid: BrandPriceGrid, cell: GridCell): string {
  for (const group of grid.groups) {
    const found = group.services.find((service) => service.id === cell.serviceId);
    if (found) return found.name;
  }
  return '';
}

/** Prices of the whole brand on one screen, saved at once (specs/catalog-admin, "Brand price grid"). */
export function BrandGrid({ brandId }: { brandId: string }) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const load = useCallback((signal: AbortSignal) => loadGrid(brandId, signal), [brandId]);
  const query = useQuery(load);
  // [seen] is the last loaded answer, [base] what the cells are compared with (a save answers with fresh data).
  const [state, setState] = useState<GridState>({ drafts: EMPTY });
  // New data from the server (refresh after a conflict): keep what the administrator typed and still differs.
  if (query.data && query.data !== state.seen) {
    setState({ seen: query.data, base: query.data, drafts: keepDrafts(query.data, state.drafts) });
  }
  const [filter, setFilter] = useState<GridFilter>(NO_FILTER);
  const focus = useFocusedModel();
  const grid = state.base;
  const dirty = grid !== undefined && changedCount(grid, state.drafts) > 0;
  useLeaveGuard(dirty && !submit.busy);

  function edit(model: GridModel, cell: GridCell, text: string) {
    setState((current) => ({ ...current, drafts: withDraft(current.drafts, model.id, cell, text) }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!grid || badCells(grid, state.drafts).length > 0) return;
    const body = updateOf(grid, state.drafts);
    const saved = await submit.run(() =>
      unwrap(api.PUT('/api/v1/admin/brands/{id}/prices', { params: { path: { id: brandId } }, body })),
    );
    if (!saved) return;
    setState((current) => ({ ...current, base: saved, drafts: EMPTY }));
    showMessage(t('admin.prices.saved'));
  }

  function refresh() {
    submit.clearErrors();
    query.reload();
  }

  if (!grid) return query.showLoader ? <LcdLoader /> : null;
  if (grid.groups.length === 0) return <p className="muted">{t('admin.prices.noModels')}</p>;
  const shown = filterGrid(grid, state.drafts, filter, focus.focused);
  return (
    <form className="adm-grid-form" onSubmit={save} onFocus={focus.onFocus} onBlur={focus.onBlur}>
      {canEdit && (
        <details className="adm-grid__hint muted adm-small">
          <summary>{t('admin.prices.grid.hintTitle')}</summary>
          <p>{t('admin.prices.grid.hint')}</p>
        </details>
      )}
      <GridFilters
        filter={filter}
        services={serviceChoices(grid)}
        shown={modelCount(shown)}
        total={modelCount(grid.groups)}
        canEdit={canEdit}
        onChange={setFilter}
      />
      {shown.length === 0 && <p className="muted">{t('admin.prices.grid.filter.nothing')}</p>}
      {shown.map((part) => (
        <GridTable
          key={part.group.deviceType}
          shown={part}
          drafts={state.drafts}
          canEdit={canEdit}
          titled={grid.groups.length > 1}
          onEdit={edit}
        />
      ))}
      {canEdit && (
        <SaveBar
          grid={grid}
          drafts={state.drafts}
          busy={submit.busy}
          stale={submit.stale}
          onRefresh={refresh}
        />
      )}
    </form>
  );
}
