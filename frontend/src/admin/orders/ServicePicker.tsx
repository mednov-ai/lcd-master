import { useCallback, useEffect } from 'react';
import type { components } from '../../api/schema';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { formatPrice } from '../../track/format';
import { LcdLoader } from '../../ui/LcdLogo';

interface Props {
  slug: string;
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
  /** The prices of the model, once they are loaded: the intake shows the total of the picked works. */
  onPrices?: (services: ModelService[]) => void;
}

export type ModelService = components['schemas']['ModelPricesView']['services'][number];

/** Works of the chosen model with today's prices; the order freezes them when it is saved. */
export function ServicePicker({ slug, value, onChange, error, onPrices }: Props) {
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/models/{slug}/prices', { params: { path: { slug } }, signal })),
    [slug],
  );
  const query = useQuery(load);
  const loaded = query.data?.services;
  useEffect(() => {
    if (loaded && onPrices) onPrices(loaded);
  }, [loaded, onPrices]);

  function toggle(id: string) {
    if (value.includes(id)) onChange(value.filter((v) => v !== id));
    else onChange([...value, id]);
  }

  if (query.showLoader) return <LcdLoader />;
  const services = query.data?.services ?? [];
  return (
    <fieldset className="adm-checks">
      <legend className="field__label">{t('admin.order.services')}</legend>
      {services.map((service) => (
        <label key={service.serviceId} className="adm-check adm-check--price">
          <input
            type="checkbox"
            checked={value.includes(service.serviceId)}
            onChange={() => toggle(service.serviceId)}
          />
          <span>{service.name}</span>
          <span className="adm-check__price">
            {service.priceRub == null
              ? t('admin.order.priceOnCheck')
              : formatPrice(service.priceRub, service.fromPrice)}
          </span>
        </label>
      ))}
      {error && (
        <span className="field__error" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}
