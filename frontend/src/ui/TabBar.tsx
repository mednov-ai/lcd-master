import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';

const READY = 'data-ready';
/** The bar is a little narrower than its tab, as the underline of the model name. */
const INSET = 8;

function place(bar: HTMLElement, nav: HTMLElement) {
  const active = nav.querySelector<HTMLElement>('.active');
  if (!active) {
    bar.style.opacity = '0';
    return;
  }
  bar.style.opacity = '1';
  bar.style.width = `${active.offsetWidth - 2 * INSET}px`;
  bar.style.transform = `translateX(${active.offsetLeft + INSET}px) skewX(-30deg)`;
}

/**
 * Slanted bar under the active link of a nav (put it inside the nav, after the links).
 * It slides to the tab the visitor opens; on the first paint it simply stands in place.
 */
export function TabBar() {
  const ref = useRef<HTMLSpanElement>(null);
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const bar = ref.current;
    const nav = bar?.parentElement;
    if (!bar || !nav) return undefined;
    nav.classList.add('has-bar');
    place(bar, nav);
    const frame = requestAnimationFrame(() => bar.setAttribute(READY, ''));
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(frame);
    const resized = new ResizeObserver(() => place(bar, nav));
    resized.observe(nav);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
    };
  }, [pathname]);

  return <span ref={ref} className="tab-bar" aria-hidden="true" />;
}
