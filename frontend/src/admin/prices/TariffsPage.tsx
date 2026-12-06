import { useCallback, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import { useToast } from '../../ui/Toast';
import { loadTariffs, PRICES_ROOT, siteLink, type TariffRow, type TariffSheet } from './catalogApi';
import { DemoBanner, useCanEdit } from './common';
import {
  BAD_PRICE,
  draftsOf,
  hasBadPrice,
  hasChanges,
  parsePrice,
  shownDemo,
  updateOf,
  type Draft,
} from './tariffs';

interface RowProps {
  index: number;
  row: TariffRow;
  draft: Draft;
  serverError?: string;
  canEdit: boolean;
  onChange: (patch: Partial<Draft>) => void;
}

function PriceRow({ index, row, draft, serverError, canEdit, onChange }: RowProps) {
  const bad = parsePrice(draft.price) === BAD_PRICE;
  const error = bad ? t('admin.prices.priceBad') : serverError;
  const errorId = `price-error-${index}`;
  return (
    <li className={shownDemo(row, draft) ? 'adm-tariff is-demo' : 'adm-tariff'}>
      <span className="adm-tariff__name">
        {row.serviceName}
        {!row.serviceVisible && <span className="adm-chip">{t('admin.prices.hiddenService')}</span>}
      </span>
      <input
        className="field__input cut adm-tariff__price"
        aria-label={`${row.serviceName}: ${t('admin.prices.price')}`}
        inputMode="numeric"
        placeholder={t('admin.prices.pricePlaceholder')}
        value={draft.price}
        disabled={!canEdit}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange({ price: e.target.value })}
      />
      <input
        className="field__input cut adm-tariff__time"
        aria-label={`${row.serviceName}: ${t('admin.prices.duration')}`}
        placeholder={t('admin.prices.durationPlaceholder')}
        value={draft.duration}
        disabled={!canEdit}
        onChange={(e) => onChange({ duration: e.target.value })}
      />
      <label className="adm-check adm-tariff__demo">
        <input
          type="checkbox"
          aria-label={`${row.serviceName}: ${t('admin.prices.demo')}`}
          checked={shownDemo(row, draft)}
          disabled={!canEdit}
          onChange={(e) => onChange({ demo: e.target.checked, demoTouched: true })}
        />
        {t('admin.prices.demo')}
      </label>
      {error && (
        <span className="field__error adm-tariff__error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </li>
  );
}

function StaleNote({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div className="adm-note adm-note--alert" role="alert">
      <span>{t('admin.prices.staleText')}</span>
      <Button variant="dark" onClick={onRefresh}>
        {t('admin.prices.refresh')}
      </Button>
    </div>
  );
}

interface FormProps {
  sheet: TariffSheet;
  onSaved: () => void;
  onRefresh: () => void;
}

/** The whole table is saved at once; a change made meanwhile in another tab is refused, not overwritten. */
function TariffForm({ sheet, onSaved, onRefresh }: FormProps) {
  const canEdit = useCanEdit();
  const { showMessage } = useToast();
  const submit = useSubmit();
  const [drafts, setDrafts] = useState(() => draftsOf(sheet));
  const changed = hasChanges(sheet, drafts);

  function change(index: number, patch: Partial<Draft>) {
    setDrafts((current) => current.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (hasBadPrice(drafts)) return;
    const path = { params: { path: { id: sheet.modelId } } };
    const body = updateOf(sheet, drafts);
    const saved = await submit.run(() =>
      unwrap(api.PUT('/api/v1/admin/models/{id}/tariffs', { ...path, body })),
    );
    if (!saved) return;
    showMessage(t('admin.prices.saved'));
    onSaved();
  }

  return (
    <form className="adm-section adm-tariffs" onSubmit={onSubmit}>
      {canEdit && <p className="muted adm-small">{t('admin.prices.demoNote')}</p>}
      <div className="adm-tariff adm-tariff--head" aria-hidden="true">
        <span>{t('admin.prices.service')}</span>
        <span>{t('admin.prices.price')}</span>
        <span>{t('admin.prices.duration')}</span>
        <span>{t('admin.prices.demo')}</span>
      </div>
      <ul className="adm-tariff-list">
        {sheet.rows.map((row, i) => (
          <PriceRow
            key={row.serviceId}
            index={i}
            row={row}
            draft={drafts[i]}
            serverError={submit.fieldErrors[`rows[${i}].priceRub`]}
            canEdit={canEdit}
            onChange={(patch) => change(i, patch)}
          />
        ))}
      </ul>
      {submit.stale && <StaleNote onRefresh={onRefresh} />}
      {canEdit && (
        <div className="adm-savebar">
          <Button type="submit" busy={submit.busy} disabled={!changed || hasBadPrice(drafts)}>
            {t('admin.prices.saveAll')}
          </Button>
          {changed && <span className="muted">{t('admin.prices.unsaved')}</span>}
        </div>
      )}
    </form>
  );
}

/** Prices of one model: price, repair time and the demo mark for every service. */
export function TariffsPage() {
  const { id = '' } = useParams();
  const load = useCallback((signal: AbortSignal) => loadTariffs(id, signal), [id]);
  const query = useQuery(load);
  const sheet = query.data;
  // Versions change on every save: a new key starts the form from what the server holds now.
  const formKey = sheet ? sheet.rows.map((row) => row.version ?? '-').join('.') : '';
  return (
    <section className="adm-page">
      <Link className="adm-back" to={PRICES_ROOT}>
        {t('admin.prices.back')}
      </Link>
      {query.showLoader && <LcdLoader />}
      {sheet && (
        <>
          <div className="adm-row adm-tariffs__head">
            <h1 className="disp adm-title">
              {sheet.brandName} {sheet.modelName}
            </h1>
            <a className="btn btn--ghost cut" href={siteLink(sheet.slug)} target="_blank" rel="noreferrer">
              {t('admin.prices.onSite')}
            </a>
          </div>
          <DemoBanner key={formKey} />
          <TariffForm key={formKey} sheet={sheet} onSaved={query.reload} onRefresh={query.reload} />
        </>
      )}
    </section>
  );
}
