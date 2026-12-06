import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { LcdLoader } from '../../ui/LcdLogo';
import { loadBrands, loadModels, PRICES_ROOT, type BrandView } from './catalogApi';
import { PricesFrame } from './common';
import { ModelList } from './ModelList';
import { NamedList, type NamedApi, type NamedItem } from './NamedList';

const brandCalls: NamedApi = {
  create: (body) => unwrap(api.POST('/api/v1/admin/brands', { body })),
  update: (id, body) => unwrap(api.PUT('/api/v1/admin/brands/{id}', { params: { path: { id } }, body })),
  remove: (id) => unwrap(api.DELETE('/api/v1/admin/brands/{id}', { params: { path: { id } } })),
};

function BrandLink({ brand, active }: { brand: NamedItem; active: boolean }) {
  return (
    <Link
      className={active ? 'adm-pick is-on' : 'adm-pick'}
      to={`${PRICES_ROOT}?brand=${brand.id}`}
      aria-current={active ? 'true' : undefined}
    >
      {brand.name}
    </Link>
  );
}

function Models({ brand }: { brand: BrandView | undefined }) {
  const brandId = brand?.id;
  const load = useCallback(
    (signal: AbortSignal) => (brandId ? loadModels(brandId, signal) : Promise.resolve([])),
    [brandId],
  );
  const query = useQuery(load);
  if (!brand) return <p className="muted">{t('admin.prices.pickBrand')}</p>;
  return (
    <div className="adm-split__main">
      <h2 className="disp adm-h2">{t('admin.prices.models', { brand: brand.name })}</h2>
      {query.showLoader && <LcdLoader />}
      {query.data && query.data.length === 0 && <p className="muted">{t('admin.prices.noModels')}</p>}
      <ModelList brandId={brand.id} models={query.data ?? []} onChanged={query.reload} />
    </div>
  );
}

/** Brands on the left, the models of the chosen brand on the right; a model opens its prices. */
export function CatalogPage() {
  const [params] = useSearchParams();
  const brands = useQuery(loadBrands);
  const chosenId = params.get('brand');
  const chosen = useMemo(
    () => (brands.data ?? []).find((b) => b.id === chosenId) ?? brands.data?.[0],
    [brands.data, chosenId],
  );
  return (
    <PricesFrame>
      {brands.showLoader && <LcdLoader />}
      <div className="adm-split">
        <div className="adm-split__side">
          <h2 className="disp adm-h2">{t('admin.prices.brands')}</h2>
          <NamedList
            items={brands.data ?? []}
            nameLabel={t('admin.prices.name')}
            addLabel={t('admin.prices.addBrand')}
            calls={brandCalls}
            renderMain={(brand) => <BrandLink brand={brand} active={brand.id === chosen?.id} />}
            onChanged={brands.reload}
          />
          <p className="muted adm-small">{t('admin.prices.brandHint')}</p>
        </div>
        <Models brand={chosen} />
      </div>
    </PricesFrame>
  );
}
