import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { api, unwrap } from '../api/client';
import { useQuery } from '../api/hooks';
import type { components } from '../api/schema';
import { t } from '../i18n';
import type { SearchModel } from '../search/search';
import { BookingSection } from './BookingSection';
import { MapBlock } from './MapBlock';
import { PricePanel } from './PricePanel';
import { QuickPick } from './QuickPick';
import { Reviews, type ReviewsData } from './Reviews';
import { SearchBox } from './SearchBox';
import { useExample } from './example';
import { useChoice, useEscapeCancel, useModelPrices, usePicked } from './selection';
import { SiteHeader } from './SiteHeader';
import { Dock, SiteFooter, Warranty } from './SiteFooter';
import { RingArcs } from './RingArcs';
import './home.css';
import './below.css';
import './backdrop.css';

const MODEL_PARAM = 'model';
/** Narrower than this the prices are under the search, so the page scrolls to them after a pick. */
const STACKED = '(max-width: 1020px)';
const rating = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const loadCatalog = (signal: AbortSignal) => unwrap(api.GET('/api/v1/catalog', { signal }));
// Reviews and the map key are extras: if they fail, the page simply goes without them.
const loadReviews = (signal: AbortSignal): Promise<ReviewsData | null> =>
  unwrap(api.GET('/api/v1/reviews', { signal })).catch(() => null);
const loadConfig = (signal: AbortSignal) =>
  unwrap(api.GET('/api/v1/site-config', { signal })).catch(() => null);

function smooth(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function Facts({ reviews }: { reviews: ReviewsData | null | undefined }) {
  const ratings = (reviews?.sources ?? []).map((s) => s.rating).filter((r): r is number => r != null);
  return (
    <p className="facts">
      {ratings.length > 0 && (
        <span>
          <span className="facts__star" aria-hidden="true">
            ★
          </span>{' '}
          <b>{rating.format(Math.min(...ratings))}</b> {t('site.facts.rating')}
        </span>
      )}
      <span>
        {t('site.facts.fastA')} <b>{t('site.facts.fastB')}</b>
      </span>
      <span>
        {t('site.facts.diagA')} <b>{t('site.facts.diagB')}</b>
      </span>
      <span>
        {t('site.facts.warrantyA')} <b>{t('site.facts.warrantyB')}</b>
      </span>
    </p>
  );
}

type Catalog = components['schemas']['CatalogView'];

/**
 * Model of the price panel: the chosen one from the address or, until there is a choice, the example.
 * Ticking a service in the example makes it the visitor's choice: the model goes into the address and the form.
 */
function usePanelModel(
  catalog: Catalog | undefined,
  slug: string | undefined,
  setParams: (params: Record<string, string>) => void,
) {
  const selected = catalog?.models.find((m) => m.slug === slug);
  const example = useExample(catalog, slug);
  const shown = selected ?? example.model;
  const picked = usePicked(shown?.slug);
  const prices = useModelPrices(shown, Boolean(example.model));
  const toggle = (serviceId: string) => {
    if (example.model) setParams({ [MODEL_PARAM]: example.model.slug });
    picked.toggle(serviceId);
  };
  return { selected, shown, example, picked, prices, toggle };
}

/** Public page: search for the model, prices under it, booking; everything on one screen of a phone. */
export function HomePage() {
  const catalog = useQuery(loadCatalog);
  const reviews = useQuery(loadReviews);
  const config = useQuery(loadConfig);
  const [params, setParams] = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const slug = params.get(MODEL_PARAM) ?? undefined;
  const { selected, shown, example, picked, prices, toggle } = usePanelModel(catalog.data, slug, setParams);
  const pick = (model: SearchModel) => {
    setParams({ [MODEL_PARAM]: model.slug });
    if (window.matchMedia(STACKED).matches)
      panel.current?.scrollIntoView({ behavior: smooth(), block: 'start' });
  };
  const reset = useCallback(() => setParams({}), [setParams]);
  const otherModel = () => {
    reset();
    window.scrollTo({ top: 0, behavior: smooth() });
    searchInput.current?.focus({ preventScroll: true });
  };

  useEscapeCancel(Boolean(slug), reset);
  const choice = useChoice(selected, prices.data, picked.ids);

  const models = catalog.data?.models ?? [];
  const brands = catalog.data?.brands ?? [];
  return (
    <>
      <SiteHeader />
      <main className="home">
        <section className="hero">
          <RingArcs place="hero" />
          <div className="wrap hero__grid">
            <div>
              <h1 className="hero__title">
                {t('site.title')}
                <span className="tri" aria-hidden="true" />
              </h1>
              <SearchBox
                models={models}
                brands={brands}
                selectedName={selected?.name}
                onPick={pick}
                onReset={reset}
                inputRef={searchInput}
              />
              <QuickPick
                models={models}
                brands={brands}
                favorites={catalog.data?.favorites ?? []}
                selectedSlug={selected?.slug}
                onPick={pick}
              />
              <Facts reviews={reviews.data} />
            </div>
            <div ref={panel} className="hero__panel">
              <PricePanel
                slug={shown?.slug}
                example={Boolean(example.model)}
                quiet={shown !== undefined && shown.slug === example.slug}
                prices={prices}
                picked={picked.ids}
                onToggle={toggle}
                onOtherModel={otherModel}
                nudge={picked.nudge}
              />
            </div>
          </div>
        </section>
        <RingArcs place="contact" />
        <div className="wrap">
          <Warranty />
          <Reviews data={reviews.data ?? undefined} />
          <MapBlock apiKey={config.data?.yandexMapsKey} />
          <BookingSection choice={choice} />
        </div>
      </main>
      <SiteFooter telegramBot={config.data?.telegramBot} />
      <Dock nudge={picked.nudge} />
    </>
  );
}
