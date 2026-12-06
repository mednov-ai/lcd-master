import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';

export type BrandView = components['schemas']['BrandView'];
export type ModelView = components['schemas']['ModelView'];
export type ServiceView = components['schemas']['ServiceView'];
export type TariffSheet = components['schemas']['TariffSheet'];
export type TariffRow = components['schemas']['TariffRow'];
export type FavoriteView = components['schemas']['FavoriteView'];

/** Admin paths of the prices section, under /admin. */
export const PRICES_ROOT = '/admin/prices';
export const modelPath = (id: string) => `${PRICES_ROOT}/models/${id}`;

/** Same limits as the server (catalog Metadata.Limits, Favorites.MAX). */
export const LIMITS = { priceMax: 1_000_000, favoritesMax: 12, aliasesMax: 20 } as const;

export const loadBrands = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/brands', { signal }));

export const loadServices = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/services', { signal }));

export const loadFavorites = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/favorites', { signal }));

export const loadStats = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/stats', { signal }));

export function loadModels(brandId: string, signal: AbortSignal) {
  return unwrap(api.GET('/api/v1/admin/models', { params: { query: { brandId } }, signal }));
}

export function loadTariffs(id: string, signal: AbortSignal) {
  return unwrap(api.GET('/api/v1/admin/models/{id}/tariffs', { params: { path: { id } }, signal }));
}

/** "13 pro, 13pro" or one per line: search names of a model without empties and repeats. */
export function parseAliases(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[\n,]/)) {
    const alias = part.trim();
    if (alias && !out.includes(alias)) out.push(alias);
  }
  return out;
}

/** Address of the model on the public site. */
export function siteLink(slug: string): string {
  return `${import.meta.env.BASE_URL}?model=${encodeURIComponent(slug)}`;
}
