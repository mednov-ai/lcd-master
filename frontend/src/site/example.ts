import { useMemo, useState } from 'react';
import type { components } from '../api/schema';
import type { SearchModel } from '../search/search';

type CatalogView = components['schemas']['CatalogView'];

/** Visible "most repaired" models in their order; a favorite whose model is hidden is skipped. */
export function favoriteModels(catalog: CatalogView): SearchModel[] {
  const out: SearchModel[] = [];
  for (const slug of catalog.favorites) {
    const model = catalog.models.find((m) => m.slug === slug);
    if (model) out.push(model);
  }
  return out;
}

/** Model at [seed] (0..1) of the list, or undefined for an empty list. */
export function exampleAt(models: SearchModel[], seed: number): SearchModel | undefined {
  if (models.length === 0) return undefined;
  return models[Math.min(models.length - 1, Math.floor(seed * models.length))];
}

export interface Example {
  /** Model whose prices fill the panel while the visitor has not chosen one; undefined after any choice. */
  model: SearchModel | undefined;
  /** The example model, also after the visitor took it over by ticking a service. */
  slug: string | undefined;
}

/**
 * Prices of a random "most repaired" model when the page opens without a model in the address
 * (specs/price-finder). Once a model is chosen, the example never comes back until the page is opened again.
 */
export function useExample(catalog: CatalogView | undefined, chosenSlug: string | undefined): Example {
  const [seed] = useState(() => Math.random());
  const [openedWithModel] = useState(() => Boolean(chosenSlug));
  const [over, setOver] = useState(Boolean(chosenSlug));
  // A choice ends the example for good: Esc or the cross then leave the empty panel.
  if (chosenSlug && !over) setOver(true);

  const candidate = useMemo(
    () => (catalog ? exampleAt(favoriteModels(catalog), seed) : undefined),
    [catalog, seed],
  );
  if (openedWithModel) return { model: undefined, slug: undefined };
  return { model: over ? undefined : candidate, slug: candidate?.slug };
}
