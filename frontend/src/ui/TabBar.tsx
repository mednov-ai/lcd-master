import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';

const READY = 'data-ready';
/** The bar is a little narrower than its tab, as the underline of the model name. */
const INSET = 8;

interface Spot {
  x: number;
  width: number;
}

/**
 * Where the bar of each nav stood last. A route change may mount the nav anew;
 * the new bar starts where the old one stood, so it still slides to the opened tab.
 */
const lastSpot = new Map<string, Spot>();

function spotOf(nav: HTMLElement): Spot | null {
  const active = nav.querySelector<HTMLElement>('.active');
  if (!active) return null;
  return { x: active.offsetLeft + INSET, width: active.offsetWidth - 2 * INSET };
}

function put(bar: HTMLElement, spot: Spot | null) {
  if (!spot) {
    bar.style.opacity = '0';
    return;
  }
  bar.style.opacity = '1';
  bar.style.width = `${spot.width}px`;
  bar.style.transform = `translateX(${spot.x}px) skewX(-30deg)`;
}

/**
 * Slanted bar under the active link of a nav (put it inside the nav, after the links).
 * It slides to the tab the visitor opens; on the very first paint it simply stands in place.
 */
export function TabBar() {
  const ref = useRef<HTMLSpanElement>(null);
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const bar = ref.current;
    const nav = bar?.parentElement;
    if (!bar || !nav) return undefined;
    nav.classList.add('has-bar');
    const key = nav.getAttribute('aria-label') ?? '';
    const target = spotOf(nav);
    const from = bar.hasAttribute(READY) ? null : lastSpot.get(key);
    put(bar, from ?? target);

    // Remembered only once the bar moves: an effect run twice (StrictMode) must still start from the old spot.
    const frame = requestAnimationFrame(() => {
      bar.setAttribute(READY, '');
      put(bar, target);
      if (target) lastSpot.set(key, target);
    });
    const resized =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => put(bar, spotOf(nav)));
    resized?.observe(nav);
    return () => {
      cancelAnimationFrame(frame);
      resized?.disconnect();
    };
  }, [pathname]);

  return <span ref={ref} className="tab-bar" aria-hidden="true" />;
}
