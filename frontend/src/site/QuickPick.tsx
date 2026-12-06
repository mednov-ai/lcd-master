import { useId, useMemo, useState } from 'react';
import { t } from '../i18n';
import type { SearchBrand, SearchModel } from '../search/search';

interface QuickPickProps {
  models: SearchModel[];
  brands: SearchBrand[];
  /** Slugs of "Most often repaired", in the order set in the admin. */
  favorites: string[];
  selectedSlug: string | undefined;
  onPick: (model: SearchModel) => void;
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

/** "Most often repaired": one tap to prices; "I don't know my model" opens the hint. */
function Popular({ models, favorites, selectedSlug, onPick }: Omit<QuickPickProps, 'brands'>) {
  const howtoId = useId();
  const [howto, setHowto] = useState(false);
  const bySlug = useMemo(() => new Map(models.map((m) => [m.slug, m])), [models]);
  const popular = favorites.map((slug) => bySlug.get(slug)).filter((m): m is SearchModel => m !== undefined);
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

/** Brand, then model: two taps to prices. */
function Brands({ models, brands, selectedSlug, onPick }: Omit<QuickPickProps, 'favorites'>) {
  const modelsId = useId();
  const [brandId, setBrandId] = useState<string>();
  const brand = brands.find((b) => b.id === brandId);
  const withModels = brands.filter((b) => models.some((m) => m.brandId === b.id));
  return (
    <div className="quick">
      <div className="quick__head">
        <span>{t('site.quick.byBrand')}</span>
      </div>
      <div className="scroller">
        {withModels.map((b) => (
          <button
            key={b.id}
            type="button"
            className={pillClass(b.id === brandId)}
            aria-expanded={b.id === brandId}
            aria-controls={modelsId}
            onClick={() => setBrandId(b.id === brandId ? undefined : b.id)}
          >
            {b.name}
          </button>
        ))}
      </div>
      {brand && (
        <div
          className="models"
          id={modelsId}
          role="group"
          aria-label={t('site.quick.models', { brand: brand.name })}
        >
          {models
            .filter((m) => m.brandId === brand.id)
            .map((model) => (
              <button
                key={model.id}
                type="button"
                className={model.slug === selectedSlug ? 'is-on' : undefined}
                aria-pressed={model.slug === selectedSlug}
                onClick={() => onPick(model)}
              >
                {model.name}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/** Popular models (one tap to prices) and brand, then model (two taps). */
export function QuickPick(props: QuickPickProps) {
  return (
    <>
      <Popular {...props} />
      <Brands {...props} />
    </>
  );
}
