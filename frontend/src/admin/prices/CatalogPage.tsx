import { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import { t } from '../../i18n';
import { LcdLoader } from '../../ui/LcdLogo';
import { loadBrands, loadModels, PRICES_ROOT, type BrandView } from './catalogApi';
import { PricesFrame } from './common';
import { PhoneModelFinder } from './PhoneModelFinder';
import { useNarrow } from '../shell/useNarrow';
import { BrandGrid } from './grid/BrandGrid';
import { ModelList } from './ModelList';
import { NamedList, type NamedApi, type NamedItem } from './NamedList';

const brandCalls: NamedApi = {
  create: (body) => unwrap(api.POST('/api/v1/admin/brands', { body })),
  update: (id, body) => unwrap(api.PUT('/api/v1/admin/brands/{id}', { params: { path: { id } }, body })),
  remove: (id) => unwrap(api.DELETE('/api/v1/admin/brands/{id}', { params: { path: { id } } })),
};

type View = 'grid' | 'models';

const pageLink = (brandId: string | undefined, view: View) => {
  const params = new URLSearchParams();
  if (brandId) params.set('brand', brandId);
  if (view === 'models') params.set('view', 'models');
  const query = params.toString();
  return query ? `${PRICES_ROOT}?${query}` : PRICES_ROOT;
};

/** Brands across the top: one click shows the brand's prices (or its models on the "Models" view). */
function BrandBar({ brands, chosen, view }: { brands: BrandView[]; chosen?: BrandView; view: View }) {
  return (
    <nav className="adm-brands" aria-label={t('admin.prices.brands')}>
      {brands.map((brand) => (
        <Link
          key={brand.id}
          className={brand.id === chosen?.id ? 'adm-brands__item is-on' : 'adm-brands__item'}
          to={pageLink(brand.id, view)}
          aria-current={brand.id === chosen?.id ? 'true' : undefined}
        >
          {brand.name}
          {!brand.visible && <span className="adm-brands__hidden">{t('admin.prices.hidden')}</span>}
        </Link>
      ))}
    </nav>
  );
}

function ViewTabs({ brandId, view }: { brandId?: string; view: View }) {
  const views: View[] = ['grid', 'models'];
  return (
    <div className="adm-views" role="group" aria-label={t('admin.prices.title')}>
      {views.map((item) => (
        <Link
          key={item}
          className={item === view ? 'adm-views__item is-on' : 'adm-views__item'}
          to={pageLink(brandId, item)}
          aria-current={item === view ? 'page' : undefined}
        >
          {t(`admin.prices.views.${item}`)}
        </Link>
      ))}
    </div>
  );
}

function Models({ brand }: { brand: BrandView }) {
  const brandId = brand.id;
  const load = useCallback((signal: AbortSignal) => loadModels(brandId, signal), [brandId]);
  const query = useQuery(load);
  return (
    <div className="adm-split__main">
      <h2 className="disp adm-h2">{t('admin.prices.models', { brand: brand.name })}</h2>
      {query.showLoader && <LcdLoader />}
      {query.data && query.data.length === 0 && <p className="muted">{t('admin.prices.noModels')}</p>}
      <ModelList brandId={brand.id} models={query.data ?? []} onChanged={query.reload} />
    </div>
  );
}

function BrandAdmin({ brands, onChanged }: { brands: BrandView[]; onChanged: () => void }) {
  return (
    <div className="adm-split__side">
      <h2 className="disp adm-h2">{t('admin.prices.brands')}</h2>
      <NamedList
        items={brands}
        nameLabel={t('admin.prices.name')}
        addLabel={t('admin.prices.addBrand')}
        calls={brandCalls}
        renderMain={(brand: NamedItem) => <span>{brand.name}</span>}
        onChanged={onChanged}
      />
      <p className="muted adm-small">{t('admin.prices.brandHint')}</p>
    </div>
  );
}

/**
 * Prices section: brands on top; "Prices" shows the brand's whole price grid,
 * "Models" manages brands and models and leads to a model's own page.
 */
export function CatalogPage() {
  const [params] = useSearchParams();
  const brands = useQuery(loadBrands);
  const chosenId = params.get('brand');
  const view: View = params.get('view') === 'models' ? 'models' : 'grid';
  const list = useMemo(() => brands.data ?? [], [brands.data]);
  const chosen = list.find((b) => b.id === chosenId) ?? list[0];
  const narrow = useNarrow();
  if (narrow && view === 'grid') {
    return (
      <PricesFrame>
        <PhoneModelFinder />
        <Link className="adm-more__row" to={pageLink(chosen?.id, 'models')}>
          {t('admin.prices.tabs.catalog')}
        </Link>
      </PricesFrame>
    );
  }
  return (
    <PricesFrame wide={view === 'grid'}>
      {brands.showLoader && <LcdLoader />}
      <BrandBar brands={list} chosen={chosen} view={view} />
      <ViewTabs brandId={chosen?.id} view={view} />
      {!chosen && brands.data && <p className="muted">{t('admin.prices.pickBrand')}</p>}
      {chosen && view === 'grid' && <BrandGrid key={chosen.id} brandId={chosen.id} />}
      {view === 'models' && (
        <div className="adm-split">
          <BrandAdmin brands={list} onChanged={brands.reload} />
          {chosen && <Models brand={chosen} />}
        </div>
      )}
    </PricesFrame>
  );
}
