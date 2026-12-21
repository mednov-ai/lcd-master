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
import { useChoice, useEscapeCancel, useModelPrices, usePicked, useTitleFocus } from './selection';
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

/** The search on the first screen: its place, its field and the way back to it. */
function useSearchSpot() {
  const input = useRef<HTMLInputElement>(null);
  const find = useRef<HTMLDivElement>(null);
  const toSearch = useCallback(() => {
    find.current?.scrollIntoView({ behavior: smooth(), block: 'center' });
    input.current?.focus({ preventScroll: true });
  }, []);
  return { input, find, toSearch };
}

export function HomePage() {
  const catalog = useQuery(loadCatalog);
  const reviews = useQuery(loadReviews);
  const config = useQuery(loadConfig);
  const [params, setParams] = useSearchParams();
  const { input: searchInput, find, toSearch } = useSearchSpot();
  const block = useRef<HTMLElement>(null);

  const slug = params.get(MODEL_PARAM) ?? undefined;
  const selected = catalog.data?.models.find((m) => m.slug === slug);
  const prices = useModelPrices(selected);
  const picked = usePicked(selected?.slug, prices.data?.services ?? NO_SERVICES);
  const choice = useChoice(selected, prices.data, picked.ids);

  const titleFocus = useTitleFocus();
  const pick = (model: SearchModel, inSearch = false) => {
    if (inSearch) titleFocus.ask(model.slug);
    setParams({ [MODEL_PARAM]: model.slug });
    scrollToNextFrame(block.current);
  };
  const clearPicked = picked.clear;
  const reset = useCallback(() => {
    setParams({});
    clearPicked();
  }, [setParams, clearPicked]);
  const otherModel = useCallback(() => {
    reset();
    toSearch();
  }, [reset, toSearch]);

  useEscapeCancel(Boolean(slug), otherModel);

  return (
    <>
      <SiteHeader onSkip={toSearch} />
      <main className="home">
        <HomeTop
          catalog={catalog.data}
          reviews={reviews.data}
          selected={selected}
          onPick={(model) => pick(model)}
          onSearchPick={(model) => pick(model, true)}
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
            titleFocus={titleFocus}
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
