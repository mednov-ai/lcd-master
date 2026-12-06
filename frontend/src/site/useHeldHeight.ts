import { useLayoutEffect, useRef } from 'react';

/** Longer than the height change (--t-mid), in case its transitionend never comes. */
const SETTLE_MS = 500;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slides the panel from the height it held to the height of its new content, then lets it go. */
function slideHeight(el: HTMLElement, from: number) {
  const to = el.offsetHeight;
  if (Math.abs(to - from) < 2 || reducedMotion()) return;
  el.style.overflow = 'hidden';
  el.style.height = `${from}px`;
  void el.offsetHeight; // start from the held height
  el.style.transition = 'height var(--t-mid) var(--ease)';
  el.style.height = `${to}px`;
  let timer = 0;
  const done = (e?: TransitionEvent) => {
    if (e && e.target !== el) return;
    el.removeEventListener('transitionend', done);
    window.clearTimeout(timer);
    el.style.height = '';
    el.style.transition = '';
    el.style.overflow = '';
  };
  el.addEventListener('transitionend', done);
  timer = window.setTimeout(done, SETTLE_MS);
}

/**
 * While the next model's prices load, the price panel keeps the height it had with the previous
 * prices, so the page below does not jump up and back down. When the prices come, the panel slides
 * to its new height instead of snapping. Returns the ref for the panel.
 */
export function useHeldHeight(showing: boolean, waiting: boolean) {
  const box = useRef<HTMLElement>(null);
  const height = useRef(0);
  const held = useRef(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (waiting && height.current > 0) {
      held.current = height.current;
      el.style.minHeight = `${held.current}px`;
      return;
    }
    el.style.minHeight = '';
    height.current = 0;
    if (!showing) {
      held.current = 0;
      return;
    }
    if (held.current > 0) slideHeight(el, held.current);
    held.current = 0;
    // The panel grows after a tick (the total line), so its height is followed, not read once.
    const observer = new ResizeObserver(() => {
      height.current = el.offsetHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [showing, waiting]);
  return box;
}
