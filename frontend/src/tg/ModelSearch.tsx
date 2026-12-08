import { useCallback, useId, useMemo, useState } from 'react';
import { api, unwrap } from '../api/client';
import { useQuery } from '../api/hooks';
import { t } from '../i18n';
import { searchModels, type SearchModel } from '../search/search';
import { formatPrice } from '../track/format';
import { Field } from '../ui/Field';
import { LcdLoader } from '../ui/LcdLogo';
import { formatDuration } from '../site/duration';

const loadCatalog = (signal: AbortSignal) => unwrap(api.GET('/api/v1/catalog', { signal }));

/** Model by the site search: Russian words, short forms and typos (src/search). */
export function ModelSearch({ onPick }: { onPick: (model: SearchModel) => void }) {
  const listId = useId();
  const catalog = useQuery(loadCatalog);
  const [text, setText] = useState('');
  const found = useMemo(
    () => (catalog.data ? searchModels(text, catalog.data.models, catalog.data.brands) : []),
    [catalog.data, text],
  );
  return (
    <div className="tg-search">
      <Field
        label={t('tg.new.model')}
        hint={t('tg.new.modelHint')}
        value={text}
        autoComplete="off"
        role="combobox"
        aria-expanded={found.length > 0}
        aria-controls={listId}
        onChange={(e) => setText(e.target.value)}
      />
      {found.length > 0 && (
        <ul className="tg-suggest" id={listId} role="listbox">
          {found.map((model) => (
            <li key={model.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => onPick(model)}>
                {model.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface PricesProps {
  slug: string;
  value: string[];
  onChange: (ids: string[]) => void;
}

/** Works of the model with prices, as on the site; the request keeps the prices of this moment. */
export function ModelPrices({ slug, value, onChange }: PricesProps) {
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/models/{slug}/prices', { params: { path: { slug } }, signal })),
    [slug],
  );
  const prices = useQuery(load);
  if (!prices.data) return prices.showLoader ? <LcdLoader /> : null;

  function toggle(id: string) {
    if (value.includes(id)) onChange(value.filter((v) => v !== id));
    else onChange([...value, id]);
  }

  return (
    <fieldset className="tg-prices">
      <legend className="field__label">{t('tg.new.services')}</legend>
      {prices.data.services.map((service) => (
        <label key={service.serviceId} className="tg-price">
          <input
            type="checkbox"
            checked={value.includes(service.serviceId)}
            onChange={() => toggle(service.serviceId)}
          />
          <span>
            {service.name}
            {service.durationMinutes != null && (
              <small className="tg-price__time"> · {formatDuration(service.durationMinutes)}</small>
            )}
          </span>
          <b>{service.priceRub == null ? t('tg.new.onCheck') : formatPrice(service.priceRub, service.fromPrice)}</b>
        </label>
      ))}
    </fieldset>
  );
}
