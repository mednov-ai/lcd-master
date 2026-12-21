import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, unwrap } from '../api/client';
import { useQuery, type Query } from '../api/hooks';
import type { SearchModel } from '../search/search';
import type { Choice } from './BookingSection';
import { ANCHORS } from './contacts';
import { tick, type ModelPrices, type PublicPrice } from './prices';

/**
 * Ticked services belong to one model: another model starts with none. [nudge] grows on each new tick.
 * [services] are the services of this model: the ones of one "one of" group exclude each other.
 */
export function usePicked(slug: string | undefined, services: PublicPrice[]) {
  const [picked, setPicked] = useState<{ slug?: string; ids: string[] }>({ ids: [] });
  const [nudge, setNudge] = useState(0);
  const ids = picked.slug === slug ? picked.ids : [];
  // From the latest state, not this render: two quick ticks must not overwrite each other.
  const toggle = (id: string) => {
    const on = ids.includes(id);
    setPicked((current) => {
      const before = current.slug === slug ? current.ids : [];
      return { slug, ids: tick(before, id, services) };
    });
    if (!on) setNudge((n) => n + 1);
  };
  /** "Other model", Esc and the cross drop the ticks: the same model picked again starts with none. */
  const clear = useCallback(() => setPicked({ ids: [] }), []);
  return { ids, toggle, clear, nudge };
}

export interface TitleFocus {
  /** Slug of the model whose heading waits for the focus. */
  slug: string | undefined;
  ask: (slug: string) => void;
  done: () => void;
}

/**
 * A pick in the search field moves the keyboard focus to the model heading: the field goes out of view,
 * and the next Tab must go into the prices. A button of a model stays on the page and keeps the focus.
 */
export function useTitleFocus(): TitleFocus {
  const [slug, setSlug] = useState<string>();
  const done = useCallback(() => setSlug(undefined), []);
  return { slug, ask: setSlug, done };
}

/** Prices of the chosen model; null while no model is chosen. */
export function useModelPrices(selected: SearchModel | undefined): Query<ModelPrices | null> {
  const slug = selected?.slug;
  const load = useCallback(
    (signal: AbortSignal): Promise<ModelPrices | null> => {
      if (!slug) return Promise.resolve(null);
      return unwrap(api.GET('/api/v1/models/{slug}/prices', { params: { path: { slug } }, signal }));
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
