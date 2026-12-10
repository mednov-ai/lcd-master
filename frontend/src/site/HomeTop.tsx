import type { Ref, RefObject } from 'react';
import type { components } from '../api/schema';
import { t } from '../i18n';
import type { SearchCatalog, SearchModel } from '../search/search';
import { QuickPick } from './QuickPick';
import type { ReviewsData } from './Reviews';
import { SearchBox } from './SearchBox';

type Catalog = components['schemas']['CatalogView'];

const rating = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** The lower rating of the two points on Yandex Maps, when the reviews have come. */
function Facts({ reviews }: { reviews: ReviewsData | null | undefined }) {
  const ratings = (reviews?.sources ?? []).map((s) => s.rating).filter((r): r is number => r != null);
  return (
    <p className="top__sub">
      {ratings.length > 0 && (
        <span className="top__rating">
          <span aria-hidden="true">★ </span>
          {t('site.top.rating', { rating: rating.format(Math.min(...ratings)) })}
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
  onReset: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** The search block: the price reminder watches it. */
  findRef: Ref<HTMLDivElement>;
}

/** Until the catalog loads the field finds nothing. */
const EMPTY_CATALOG: SearchCatalog = { models: [], brands: [] };

/** First screen: the workshop photo under a steel shade, the question, the search and "most repaired". */
export function HomeTop({ catalog, reviews, selected, onPick, onReset, inputRef, findRef }: HomeTopProps) {
  const models = catalog?.models ?? [];
  const brands = catalog?.brands ?? [];
  return (
    <section className="top">
      <div className="top__photo" aria-hidden="true" />
      <div className="wrap top__in">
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
            onPick={onPick}
            onReset={onReset}
            inputRef={inputRef}
          />
          <QuickPick
            models={models}
            brands={brands}
            favorites={catalog?.favorites ?? []}
            selectedSlug={selected?.slug}
            onPick={onPick}
          />
        </div>
      </div>
    </section>
  );
}
