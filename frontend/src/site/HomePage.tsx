import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { api, unwrap } from '../api/client';
import { useQuery } from '../api/hooks';
import type { SearchModel } from '../search/search';
import { BookingSection } from './BookingSection';
import { GearStrip } from './GearStrip';
import { HomeTop } from './HomeTop';
import { MapBlock } from './MapBlock';
import { PointsBlock } from './PointsBlock';
import { PriceNudge } from './PriceNudge';
import { PricePanel } from './PricePanel';
import { PricesBlock } from './PricesBlock';
import { Reviews, type ReviewsData } from './Reviews';
import type { PublicPrice } from './prices';
import { useChoice, useEscapeCancel, useModelPrices, usePicked } from './selection';
import { SiteHeader } from './SiteHeader';
import { Dock, SiteFooter } from './SiteFooter';
import './home.css';
import './top.css';
import { smooth } from './scroll';
import './prices.css';
import './below.css';

const MODEL_PARAM = 'model';

const loadCatalog = (signal: AbortSignal) => unwrap(api.GET('/api/v1/catalog', { signal }));
// Reviews and the map key are extras: if they fail, the page simply goes without them.
const loadReviews = (signal: AbortSignal): Promise<ReviewsData | null> =>
  unwrap(api.GET('/api/v1/reviews', { signal })).catch(() => null);
const loadConfig = (signal: AbortSignal) =>
  unwrap(api.GET('/api/v1/site-config', { signal })).catch(() => null);

/** Scrolls to [el] in the next frame, when the prices have started to open. */
function scrollToNextFrame(el: HTMLElement | null) {
  requestAnimationFrame(() => el?.scrollIntoView({ behavior: smooth(), block: 'start' }));
}

/**
 * Public page: the first screen with the search, the prices folded until a model is chosen,
 * reviews, the points, the map and booking. The chosen model lives in the address (?model=).
 */
/** Until the prices of the model come there is nothing to tick. */
const NO_SERVICES: PublicPrice[] = [];

export function HomePage() {
  const catalog = useQuery(loadCatalog);
  const reviews = useQuery(loadReviews);
  const config = useQuery(loadConfig);
  const [params, setParams] = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const find = useRef<HTMLDivElement>(null);
  const block = useRef<HTMLElement>(null);

  const slug = params.get(MODEL_PARAM) ?? undefined;
  const selected = catalog.data?.models.find((m) => m.slug === slug);
  const prices = useModelPrices(selected);
  const picked = usePicked(selected?.slug, prices.data?.services ?? NO_SERVICES);
  const choice = useChoice(selected, prices.data, picked.ids);

  const pick = (model: SearchModel) => {
    setParams({ [MODEL_PARAM]: model.slug });
    scrollToNextFrame(block.current);
  };
  const clearPicked = picked.clear;
  const reset = useCallback(() => {
    setParams({});
    clearPicked();
  }, [setParams, clearPicked]);
  const toSearch = useCallback(() => {
    find.current?.scrollIntoView({ behavior: smooth(), block: 'center' });
    searchInput.current?.focus({ preventScroll: true });
  }, []);
  const otherModel = useCallback(() => {
    reset();
    toSearch();
  }, [reset, toSearch]);

  useEscapeCancel(Boolean(slug), otherModel);

  return (
    <>
      <SiteHeader />
      <main className="home">
        <HomeTop
          catalog={catalog.data}
          reviews={reviews.data}
          selected={selected}
          onPick={pick}
          onReset={reset}
          inputRef={searchInput}
          findRef={find}
        />
        <PricesBlock open={Boolean(selected)} onBar={toSearch} blockRef={block}>
          <PricePanel
            slug={selected?.slug}
            prices={prices}
            picked={picked.ids}
            onToggle={picked.toggle}
            onOtherModel={otherModel}
            nudge={picked.nudge}
          />
        </PricesBlock>
        <div className="wrap">
          <Reviews data={reviews.data ?? undefined} />
        </div>
        <GearStrip />
        <PointsBlock />
        <div className="wrap">
          <MapBlock apiKey={config.data?.yandexMapsKey} />
        </div>
        <BookingSection choice={choice} />
      </main>
      <SiteFooter telegramBot={config.data?.telegramBot} />
      <PriceNudge
        search={find}
        prices={block}
        choice={choice}
        onAsk={toSearch}
        onBack={() => scrollToNextFrame(block.current)}
        nudge={picked.nudge}
      />
      <Dock nudge={picked.nudge} />
    </>
  );
}
