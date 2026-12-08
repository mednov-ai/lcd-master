import { t, type MessageKey } from '../../../i18n';
import { formatDuration } from '../../../site/duration';
import { formatPrice } from '../../../track/format';
import type { SheetChange, SheetReport } from './sheetApi';

/** Long lists are cut: the administrator sees the start and how many more there are. */
const SHOWN = 200;

type SheetError = SheetReport['errors'][number];

function place(error: SheetError): string {
  if (!error.sheet) return t('admin.prices.sheet.wholeFile');
  if (error.row == null) return error.sheet;
  if (!error.column) return t('admin.prices.sheet.place', { sheet: error.sheet, row: error.row });
  return t('admin.prices.sheet.placeColumn', { sheet: error.sheet, row: error.row, column: error.column });
}

function valueText(change: SheetChange, value: string | null | undefined, from: boolean): string {
  if (value == null) return t('admin.prices.sheet.none');
  if (change.field === 'PRICE') return formatPrice(Number(value), from);
  return formatDuration(Number(value));
}

function More({ total }: { total: number }) {
  if (total <= SHOWN) return null;
  return <p className="muted adm-small">{t('admin.prices.sheet.more', { n: total - SHOWN })}</p>;
}

function Errors({ errors }: { errors: SheetError[] }) {
  return (
    <div className="adm-sheet__group" role="alert">
      <h3 className="adm-h3">{t('admin.prices.sheet.errors')}</h3>
      <ul className="adm-sheet__errors">
        {errors.slice(0, SHOWN).map((error, i) => (
          <li key={i}>
            <span className="adm-sheet__place">{place(error)}</span> — {error.message}
          </li>
        ))}
      </ul>
      <More total={errors.length} />
    </div>
  );
}

function Changes({ title, changes }: { title: string; changes: SheetChange[] }) {
  return (
    <div className="adm-sheet__group">
      <h3 className="adm-h3">{title}</h3>
      <div className="adm-sheet__scroll">
        <table className="adm-sheet__table">
          <thead>
            <tr>
              <th scope="col">{t('admin.prices.sheet.model')}</th>
              <th scope="col">{t('admin.prices.sheet.service')}</th>
              <th scope="col">{t('admin.prices.sheet.before')}</th>
              <th scope="col">{t('admin.prices.sheet.after')}</th>
            </tr>
          </thead>
          <tbody>
            {changes.slice(0, SHOWN).map((change, i) => (
              <tr key={i}>
                <td>{`${change.brand} ${change.model}`}</td>
                <td>
                  {change.service}
                  {change.field !== 'PRICE' && (
                    <span className="muted">
                      {' '}
                      · {t(`admin.prices.sheet.fields.${change.field}` as MessageKey)}
                    </span>
                  )}
                </td>
                <td>{valueText(change, change.before, change.beforeFrom)}</td>
                <td>{valueText(change, change.after, change.afterFrom)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <More total={changes.length} />
    </div>
  );
}

function NewModels({ models }: { models: SheetReport['newModels'] }) {
  return (
    <div className="adm-sheet__group">
      <h3 className="adm-h3">{t('admin.prices.sheet.newModels')}</h3>
      <ul className="adm-sheet__list">
        {models.slice(0, SHOWN).map((model) => (
          <li key={`${model.brand}\n${model.name}`}>
            {`${model.brand} ${model.name}`}
            <span className="muted"> · {t(`admin.prices.grid.types.${model.deviceType}` as MessageKey)}</span>
            {model.newBrand && <span className="muted"> · {t('admin.prices.sheet.newBrand')}</span>}
            {model.similar && (
              <span className="adm-sheet__similar">
                {' '}
                {t('admin.prices.sheet.similar', { name: model.similar })}
              </span>
            )}
          </li>
        ))}
      </ul>
      <More total={models.length} />
    </div>
  );
}

function Favorites({ favorites }: { favorites: NonNullable<SheetReport['favorites']> }) {
  return (
    <div className="adm-sheet__group">
      <h3 className="adm-h3">{t('admin.prices.sheet.favorites')}</h3>
      <div className="adm-sheet__favs">
        {(['before', 'after'] as const).map((side) => (
          <div key={side}>
            <p className="muted adm-small">{t(`admin.prices.sheet.${side}`)}</p>
            <ol className="adm-sheet__list">
              {favorites[side].map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}

/** What the checked file would change, by group (specs/price-sheet, "Check before applying"). */
export function SheetReportView({ report }: { report: SheetReport }) {
  return (
    <div className="adm-sheet__report">
      {report.errors.length > 0 && <Errors errors={report.errors} />}
      {report.cleared.length > 0 && (
        <Changes title={t('admin.prices.sheet.cleared')} changes={report.cleared} />
      )}
      {report.changes.length > 0 && (
        <Changes title={t('admin.prices.sheet.changes')} changes={report.changes} />
      )}
      {report.newModels.length > 0 && <NewModels models={report.newModels} />}
      {report.favorites && <Favorites favorites={report.favorites} />}
    </div>
  );
}
