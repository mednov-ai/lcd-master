import { useState, type Ref, type RefObject } from 'react';
import type { components } from '../api/schema';
import { t } from '../i18n';
import type { SearchCatalog, SearchModel } from '../search/search';
import { QuickPick } from './QuickPick';
import type { ReviewsData } from './Reviews';
import { SearchBox } from './SearchBox';

type Catalog = components['schemas']['CatalogView'];

const rating = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Stands in for the rating while the reviews load: the line keeps its length and does not jump. */
const PLACEHOLDER_RATING = 5;

/**
 * The lower rating of the two points on Yandex Maps. While the reviews load (undefined) an invisible
 * stand-in holds its place; when they fail (null) or carry no rating the place goes.
 */
function Facts({ reviews }: { reviews: ReviewsData | null | undefined }) {
  const ratings = (reviews?.sources ?? []).map((s) => s.rating).filter((r): r is number => r != null);
  const waiting = reviews === undefined;
  const shown = waiting ? PLACEHOLDER_RATING : Math.min(...ratings);
  return (
    <p className="top__sub">
      {(waiting || ratings.length > 0) && (
        <span
          className={waiting ? 'top__rating is-waiting' : 'top__rating'}
          aria-hidden={waiting || undefined}
        >
          <span aria-hidden="true">★ </span>
          {t('site.top.rating', { rating: rating.format(shown) })}
        </span>
      )}
      {t('site.top.facts')}
    </p>
  );
}

interface HomeTopProps {
  catalog: Catalog | undefined;
  reviews: ReviewsData | null | undefined;
  selected: SearchModel | undefined;
  onPick: (model: SearchModel) => void;
  /** A pick in the search field: the same pick, and the keyboard focus follows to the prices. */
  onSearchPick: (model: SearchModel) => void;
  onReset: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** The search block: the price reminder watches it. */
  findRef: Ref<HTMLDivElement>;
}

/** Until the catalog loads the field finds nothing. */
const EMPTY_CATALOG: SearchCatalog = { models: [], brands: [] };

/** First screen: the workshop photo under a steel shade, the question, the search and "most repaired". */
export function HomeTop(props: HomeTopProps) {
  const { catalog, reviews, selected, onPick, onSearchPick, onReset, inputRef, findRef } = props;
  const models = catalog?.models ?? [];
  const brands = catalog?.brands ?? [];
  // The models of a brand open here, after the block that stands on the bottom edge of the screen.
  const [modelsSlot, setModelsSlot] = useState<HTMLDivElement | null>(null);
  return (
    <section className="top">
      <div className="top__photo" aria-hidden="true" />
      <div className="wrap top__box">
        <div className="top__in">
          <p className="top__eyebrow">{t('site.top.eyebrow')}</p>
          <h1 className="top__title">
            {t('site.top.titleA')}
            <br />
            {t('site.top.titleB')}
          </h1>
          <Facts reviews={reviews} />
          <div className="top__find" ref={findRef}>
            <p className="top__hint">
              <span className="top__dot" aria-hidden="true" />
              {t('site.top.hint')}
            </p>
            <SearchBox
              catalog={catalog ?? EMPTY_CATALOG}
              selectedName={selected?.name}
              onPick={onSearchPick}
              onReset={onReset}
              inputRef={inputRef}
            />
            <QuickPick
              models={models}
              brands={brands}
              favorites={catalog?.favorites ?? []}
              selectedSlug={selected?.slug}
              onPick={onPick}
              waiting={catalog === undefined}
              modelsSlot={modelsSlot}
            />
          </div>
        </div>
        <div className="top__models" ref={setModelsSlot} />
      </div>
    </section>
  );
}
