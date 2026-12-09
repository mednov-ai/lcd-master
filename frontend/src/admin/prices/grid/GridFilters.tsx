import { useId, useState } from 'react';
import { t, type MessageKey } from '../../../i18n';
import { plural } from '../../../site/plural';
import { Button } from '../../../ui/Button';
import { Field } from '../../../ui/Field';
import { Check } from '../common';
import { isFiltered, NO_FILTER, type GridFilter, type ServiceChoice } from './gridFilter';

interface Props {
  filter: GridFilter;
  services: ServiceChoice[];
  shown: number;
  total: number;
  /** "Only changed" makes sense only for those who can type prices. */
  canEdit: boolean;
  onChange: (filter: GridFilter) => void;
}

/** How many filters besides the search are set: the count on the "Filters" button of a phone. */
function extraCount(filter: GridFilter): number {
  let count = 0;
  if (filter.service !== '') count++;
  if (filter.noPrice) count++;
  if (filter.changed) count++;
  return count;
}

function ServiceSelect({ filter, services, onChange }: Pick<Props, 'filter' | 'services' | 'onChange'>) {
  const id = useId();
  const grouped = services.length > 1;
  return (
    <div className="field adm-grid__more">
      <label className="field__label" htmlFor={id}>
        {t('admin.prices.grid.filter.service')}
      </label>
      <select
        id={id}
        className="adm-select cut"
        value={filter.service}
        onChange={(e) => onChange({ ...filter, service: e.target.value })}
      >
        <option value="">{t('admin.prices.grid.filter.allServices')}</option>
        {services.map((choice) => {
          const options = choice.options.map((option) => (
            <option key={option.key} value={option.key}>
              {option.name}
            </option>
          ));
          if (!grouped) return options;
          const label = t(`admin.prices.grid.types.${choice.deviceType}` as MessageKey);
          return (
            <optgroup key={choice.deviceType} label={label}>
              {options}
            </optgroup>
          );
        })}
      </select>
    </div>
  );
}

/**
 * The row over the brand grid: search, one service, empty and changed prices (specs/catalog-admin).
 * On a phone only the search stays in view, the rest opens under "Filters".
 */
export function GridFilters({ filter, services, shown, total, canEdit, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<GridFilter>) => onChange({ ...filter, ...patch });
  const extra = extraCount(filter);
  const moreLabel =
    extra > 0 ? t('admin.prices.grid.filter.moreCount', { n: extra }) : t('admin.prices.grid.filter.more');
  return (
    <div
      className={open ? 'adm-grid__filters is-open' : 'adm-grid__filters'}
      role="search"
      aria-label={t('admin.prices.grid.filter.label')}
    >
      <div className="adm-row">
        <Field
          type="search"
          label={t('admin.prices.grid.filter.search')}
          placeholder={t('admin.prices.grid.filter.searchHint')}
          autoComplete="off"
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        <Button
          variant="ghost"
          className="adm-grid__toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {moreLabel}
        </Button>
        <ServiceSelect filter={filter} services={services} onChange={onChange} />
        <div className="adm-grid__checks adm-grid__more">
          <Check
            label={t('admin.prices.grid.filter.noPrice')}
            checked={filter.noPrice}
            onChange={(noPrice) => set({ noPrice })}
          />
          {canEdit && (
            <Check
              label={t('admin.prices.grid.filter.changed')}
              checked={filter.changed}
              onChange={(changed) => set({ changed })}
            />
          )}
        </div>
      </div>
      {isFiltered(filter) && (
        <div className="adm-grid__found">
          <span className="muted" role="status">
            {plural('admin.prices.grid.filter.shown', total, { shown })}
          </span>
          <Button variant="ghost" onClick={() => onChange(NO_FILTER)}>
            {t('admin.prices.grid.filter.reset')}
          </Button>
        </div>
      )}
    </div>
  );
}
