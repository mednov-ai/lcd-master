import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from '../i18n';
import type { SearchBrand, SearchModel } from '../search/search';
import { smooth } from './scroll';

interface QuickPickProps {
  models: SearchModel[];
  brands: SearchBrand[];
  /** Slugs of "Most often repaired", in the order set in the admin. */
  favorites: string[];
  selectedSlug: string | undefined;
  onPick: (model: SearchModel) => void;
  /** The catalog has not come yet: hold its place. */
  waiting?: boolean;
  /**
   * Where the models of a brand go: a place below the first screen's own block, so the list grows
   * down and moves nothing above it. Without it the list stands under the brands.
   */
  modelsSlot?: HTMLElement | null;
}

function pillClass(on: boolean): string {
  return on ? 'pill cut is-on' : 'pill cut';
}

/** How to find the model in the phone settings ("I don't know my model"). */
function HowTo({ id }: { id: string }) {
  return (
    <p className="howto cut" id={id}>
      <b>{t('site.quick.iphoneLabel')}</b> {t('site.quick.iphone')} <b>{t('site.quick.androidLabel')}</b>{' '}
      {t('site.quick.android')} {t('site.quick.bring')}
    </p>
  );
}

type PopularKeys = 'models' | 'favorites' | 'selectedSlug' | 'onPick';
type BrandKeys = 'models' | 'brands' | 'selectedSlug' | 'onPick' | 'modelsSlot';

/** "Most often repaired": one tap to prices; "I don't know my model" opens the hint. */
function Popular({ models, favorites, selectedSlug, onPick }: Pick<QuickPickProps, PopularKeys>) {
  const howtoId = useId();
  const [howto, setHowto] = useState(false);
  const bySlug = useMemo(() => new Map(models.map((m) => [m.slug, m])), [models]);
  const popular = favorites.map((slug) => bySlug.get(slug)).filter((m): m is SearchModel => m !== undefined);
  if (popular.length === 0) return null;
  return (
    <div className="quick">
      <div className="quick__head">
        <span>{t('site.quick.popular')}</span>
        <button
          type="button"
          className="quick__howto"
          aria-expanded={howto}
          aria-controls={howtoId}
          onClick={() => setHowto(!howto)}
        >
          {t('site.quick.howtoButton')}
        </button>
      </div>
      {howto && <HowTo id={howtoId} />}
      <div className="scroller">
        {popular.map((model) => (
          <button
            key={model.id}
            type="button"
            className={pillClass(model.slug === selectedSlug)}
            aria-pressed={model.slug === selectedSlug}
            onClick={() => onPick(model)}
          >
            {model.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Brands on view before "all": the rest open in place, so brand and model stay two taps. */
const FIRST_BRANDS = 6;

interface BrandModelsProps {
  id: string;
  brand: SearchBrand;
  models: SearchModel[];
  selectedSlug: string | undefined;
  onPick: (model: SearchModel) => void;
}

/**
 * Models of the opened brand. When they open, the page scrolls just enough to show the first row
 * (on a phone it would open below the "Call / Book" bar); a row already on view moves nothing.
 */
function BrandModels({ id, brand, models, selectedSlug, onPick }: BrandModelsProps) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = list.current?.querySelector('button');
    first?.scrollIntoView({ behavior: smooth(), block: 'nearest' });
  }, [brand.id]);
  return (
    <div
      className="models"
      id={id}
      ref={list}
      role="group"
      aria-label={t('site.quick.models', { brand: brand.name })}
    >
      {models
        .filter((m) => m.brandId === brand.id)
        .map((model) => (
          <button
            key={model.id}
            type="button"
            className={model.slug === selectedSlug ? 'cut is-on' : 'cut'}
            aria-pressed={model.slug === selectedSlug}
            onClick={() => onPick(model)}
          >
            {model.name}
          </button>
        ))}
    </div>
  );
}

/** Brand, then model: two taps to prices. Brands are a quiet line of text buttons. */
function Brands({ models, brands, selectedSlug, onPick, modelsSlot }: Pick<QuickPickProps, BrandKeys>) {
  const modelsId = useId();
  const [brandId, setBrandId] = useState<string>();
  const [all, setAll] = useState(false);
  const brand = brands.find((b) => b.id === brandId);
  const withModels = brands.filter((b) => models.some((m) => m.brandId === b.id));
  const listed = all ? withModels : withModels.slice(0, FIRST_BRANDS);
  const list = brand && (
    <BrandModels id={modelsId} brand={brand} models={models} selectedSlug={selectedSlug} onPick={onPick} />
  );
  return (
    <div className="brands">
      <p className="brands__row">
        <span className="brands__lead">{t('site.quick.otherBrand')}</span>
        {listed.map((b) => (
          <button
            key={b.id}
            type="button"
            className={b.id === brandId ? 'brands__b is-on' : 'brands__b'}
            aria-expanded={b.id === brandId}
            aria-controls={modelsId}
            onClick={() => setBrandId(b.id === brandId ? undefined : b.id)}
          >
            {b.name}
          </button>
        ))}
        {withModels.length > FIRST_BRANDS && (
          <button
            type="button"
            className="brands__b brands__all"
            aria-expanded={all}
            onClick={() => setAll(!all)}
          >
            {all ? t('site.quick.fewerBrands') : t('site.quick.allBrands')}
          </button>
        )}
      </p>
      {modelsSlot ? list && createPortal(list, modelsSlot) : list}
    </div>
  );
}

/** Invisible pills that hold the place of "most repaired" until the catalog comes. */
const GHOST_PILLS = 6;

/**
 * Until the catalog comes: an invisible stand-in of the same height. The first screen stands on its
 * bottom edge, so without it the title and the search would jump up when the models arrive.
 */
function Waiting() {
  return (
    <div className="quick-wait" aria-hidden="true">
      <div className="quick">
        <div className="quick__head">
          <span>{t('site.quick.popular')}</span>
          <span className="quick__howto">{t('site.quick.howtoButton')}</span>
        </div>
        <div className="scroller">
          {Array.from({ length: GHOST_PILLS }, (_, i) => (
            <span key={i} className="pill cut quick-wait__pill" />
          ))}
        </div>
      </div>
      <div className="brands">
        <p className="brands__row">
          <span className="brands__lead">{t('site.quick.otherBrand')}</span>
          <span className="brands__b" />
        </p>
      </div>
    </div>
  );
}

/** Popular models (one tap to prices) and brand, then model (two taps). */
export function QuickPick(props: QuickPickProps) {
  if (props.waiting) return <Waiting />;
  return (
    <>
      <Popular {...props} />
      <Brands {...props} />
    </>
  );
}
