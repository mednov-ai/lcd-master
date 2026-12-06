import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, unwrap } from '../api/client';
import { useQuery, type Query } from '../api/hooks';
import type { SearchModel } from '../search/search';
import type { Choice } from './BookingSection';
import { ANCHORS } from './contacts';
import type { ModelPrices } from './prices';

/** Ticked services belong to one model: another model starts with none. [nudge] grows on each new tick. */
export function usePicked(slug: string | undefined) {
  const [picked, setPicked] = useState<{ slug?: string; ids: string[] }>({ ids: [] });
  const [nudge, setNudge] = useState(0);
  const ids = picked.slug === slug ? picked.ids : [];
  const toggle = (id: string) => {
    const on = ids.includes(id);
    setPicked({ slug, ids: on ? ids.filter((x) => x !== id) : [...ids, id] });
    if (!on) setNudge((n) => n + 1);
  };
  return { ids, toggle, nudge };
}

/**
 * Prices of the model in the panel; null while there is none. [quiet] is for the example the visitor did not ask
 * for: if it fails, the page keeps the empty panel without an error toast.
 */
export function useModelPrices(shown: SearchModel | undefined, quiet: boolean): Query<ModelPrices | null> {
  const slug = shown?.slug;
  const quietRef = useRef(quiet);
  // Declared before useQuery: this effect runs first, so the load below sees the current value.
  useEffect(() => {
    quietRef.current = quiet;
  }, [quiet]);
  const load = useCallback(
    (signal: AbortSignal): Promise<ModelPrices | null> => {
      if (!slug) return Promise.resolve(null);
      const call = unwrap(api.GET('/api/v1/models/{slug}/prices', { params: { path: { slug } }, signal }));
      if (!quietRef.current) return call;
      return call.catch(() => null);
    },
    [slug],
  );
  return useQuery(load);
}

/** Esc cancels the chosen phone; the search field takes the first press itself, the form keeps the model. */
export function useEscapeCancel(active: boolean, cancel: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !active) return;
      if (e.target instanceof Element && e.target.closest(`#${ANCHORS.book}`)) return;
      e.preventDefault();
      cancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, cancel]);
}

/** What goes into the request: the model and the ticked services with their prices of this moment. */
export function useChoice(
  selected: SearchModel | undefined,
  prices: ModelPrices | null | undefined,
  picked: string[],
): Choice | undefined {
  return useMemo(() => {
    if (!selected) return undefined;
    const data = prices && prices.slug === selected.slug ? prices : undefined;
    const services = data ? data.services.filter((s) => picked.includes(s.serviceId)) : [];
    return { slug: selected.slug, name: data?.name ?? selected.name, services };
  }, [selected, prices, picked]);
}
