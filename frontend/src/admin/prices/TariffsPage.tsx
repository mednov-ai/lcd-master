import { useCallback, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery, useSubmit } from '../../api/hooks';
import { t } from '../../i18n';
import { Button } from '../../ui/Button';
import { LcdLoader } from '../../ui/LcdLogo';
import { useToast } from '../../ui/Toast';
import { loadTariffs, PRICES_ROOT, siteLink, type TariffRow, type TariffSheet } from './catalogApi';
import { BAD_DURATION, formatDuration, parseHours } from '../../site/duration';
import { formatPrice } from '../../track/format';
import { useNarrow } from '../shell/useNarrow';
import { useCanEdit } from './common';
import {
  BAD_PRICE,
  changedCount,
  draftsOf,
  fromWithoutPrice,
  hasBadInput,
  hasChanges,
  parsePrice,
  rowChanged,
  updateOf,
  type Draft,
} from './tariffs';

interface RowProps {
  index: number;
  row: TariffRow;
  draft: Draft;
  priceServerError?: string;
  timeServerError?: string;
  canEdit: boolean;
  /** Differs from what the server holds: the row is highlighted until it is saved. */
  changed: boolean;
  onChange: (patch: Partial<Draft>) => void;
}

function priceErrorOf(draft: Draft, serverError?: string): string | undefined {
  if (parsePrice(draft.price) === BAD_PRICE) return t('admin.prices.priceBad');
  if (fromWithoutPrice(draft)) return t('admin.prices.fromWithoutPrice');
  return serverError;
}

/** A row without inputs for whoever may not change prices, on a phone (specs/admin-mobile). */
function ReadRow({ row }: { row: TariffRow }) {
  const price =
    row.priceRub == null ? t('admin.prices.pricePlaceholder') : formatPrice(row.priceRub, row.fromPrice);
  return (
    <li className="adm-tariff adm-tariff--read">
      <span className="adm-tariff__name">
        {row.serviceName}
        {!row.serviceVisible && <span className="adm-chip">{t('admin.prices.hiddenService')}</span>}
      </span>
      <span className="muted">{row.durationMinutes == null ? '' : formatDuration(row.durationMinutes)}</span>
      <b className="adm-tariff__value">{price}</b>
    </li>
  );
}

function PriceRow({
  index,
  row,
  draft,
  priceServerError,
  timeServerError,
  canEdit,
  changed,
  onChange,
}: RowProps) {
  const priceError = priceErrorOf(draft, priceServerError);
  const timeError =
    parseHours(draft.duration) === BAD_DURATION ? t('admin.prices.durationBad') : timeServerError;
  const priceErrorId = `price-error-${index}`;
  const timeErrorId = `time-error-${index}`;
  return (
    <li className={changed ? 'adm-tariff is-changed' : 'adm-tariff'}>
      <span className="adm-tariff__name">
        {row.serviceName}
        {!row.serviceVisible && <span className="adm-chip">{t('admin.prices.hiddenService')}</span>}
      </span>
      <label className="adm-check adm-tariff__from" title={t('admin.prices.fromLabel')}>
        <input
          type="checkbox"
          aria-label={`${row.serviceName}: ${t('admin.prices.fromLabel')}`}
          checked={draft.from}
          disabled={!canEdit}
          onChange={(e) => onChange({ from: e.target.checked })}
        />
        {t('admin.prices.from')}
      </label>
      <input
        className="field__input cut adm-tariff__price"
        aria-label={`${row.serviceName}: ${t('admin.prices.price')}`}
        inputMode="numeric"
        placeholder={t('admin.prices.pricePlaceholder')}
        value={draft.price}
        disabled={!canEdit}
        aria-invalid={priceError ? true : undefined}
        aria-describedby={priceError ? priceErrorId : undefined}
        onChange={(e) => onChange({ price: e.target.value })}
      />
      <input
        className="field__input cut adm-tariff__time"
        aria-label={`${row.serviceName}: ${t('admin.prices.duration')}`}
        inputMode="decimal"
        placeholder={t('admin.prices.durationPlaceholder')}
        value={draft.duration}
        disabled={!canEdit}
        aria-invalid={timeError ? true : undefined}
        aria-describedby={timeError ? timeErrorId : undefined}
        onChange={(e) => onChange({ duration: e.target.value })}
      />
      {priceError && (
        <span className="field__error adm-tariff__error" id={priceErrorId} role="alert">
          {priceError}
        </span>
      )}
      {timeError && (
        <span className="field__error adm-tariff__error" id={timeErrorId} role="alert">
          {timeError}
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
  const count = changedCount(sheet, drafts);
  const narrow = useNarrow();
  const readOnly = narrow && !canEdit;

  function change(index: number, patch: Partial<Draft>) {
    setDrafts((current) => current.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (hasBadInput(drafts)) return;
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
      {canEdit && <p className="muted adm-small">{t('admin.prices.durationHint')}</p>}
      <div className="adm-tariff adm-tariff--head" aria-hidden="true">
        <span>{t('admin.prices.service')}</span>
        <span />
        <span>{t('admin.prices.price')}</span>
        <span>{t('admin.prices.duration')}</span>
      </div>
      <ul className="adm-tariff-list">
        {readOnly && sheet.rows.map((row) => <ReadRow key={row.serviceId} row={row} />)}
        {!readOnly &&
          sheet.rows.map((row, i) => (
            <PriceRow
              key={row.serviceId}
              index={i}
              row={row}
              draft={drafts[i]}
              priceServerError={submit.fieldErrors[`rows[${i}].priceRub`]}
              timeServerError={submit.fieldErrors[`rows[${i}].durationMinutes`]}
              canEdit={canEdit}
              changed={rowChanged(row, drafts[i])}
              onChange={(patch) => change(i, patch)}
            />
          ))}
      </ul>
      {submit.stale && <StaleNote onRefresh={onRefresh} />}
      {canEdit && (
        <div className="adm-savebar">
          <Button type="submit" busy={submit.busy} disabled={!changed || hasBadInput(drafts)}>
            {narrow ? t('admin.prices.saveCount', { count }) : t('admin.prices.saveAll')}
          </Button>
          {changed && <span className="muted">{t('admin.prices.unsaved')}</span>}
        </div>
      )}
    </form>
  );
}

/** Prices of one model: price and repair time in hours for every service. */
export function TariffsPage() {
  const { id = '' } = useParams();
  const load = useCallback((signal: AbortSignal) => loadTariffs(id, signal), [id]);
  const query = useQuery(load);
  const sheet = query.data;
  // Versions change on every save: a new key starts the form from what the server holds now.
  const formKey = sheet ? sheet.rows.map((row) => row.version ?? '-').join('.') : '';
  return (
    <section className="adm-page adm-page--wide">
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
          <TariffForm key={formKey} sheet={sheet} onSaved={query.reload} onRefresh={query.reload} />
        </>
      )}
    </section>
  );
}
