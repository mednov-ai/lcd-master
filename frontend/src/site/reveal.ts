/**
 * Blocks below the first screen open with a slanted curtain (60 degrees, like the side of the LCD
 * triangle) the first time they come on screen; see `[data-reveal]` in below.css.
 *
 * States in the `data-reveal` attribute (an attribute, not a class: React re-rendering the class name
 * must not reset it): `armed` hides the block, `opening` runs the curtain, no attribute means open.
 * Only a clip-path moves, so the block keeps its size and place and anchors lead where they did.
 */
const ATTR = 'data-reveal';

/** Share of the block (or of the screen, for a block taller than it) on screen that starts the curtain. */
const THRESHOLD = 0.15;

/**
 * Blocks that come on screen this soon after the page started open at once: on a reload or "Back"
 * the browser puts the page back where it was, and that is not the visitor scrolling.
 */
export const SETTLE_MS = 1500;

/** The curtain lasts 0.6 s (below.css); past this the clip is taken off even without transitionend. */
const DONE_MS = 900;

/** tan(30 deg): the slant of the curtain edge per pixel of block height. */
const SLANT = Math.tan(Math.PI / 6);

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function onScreen(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  return box.top < window.innerHeight && box.bottom > 0;
}

function seenEnough(el: HTMLElement): boolean {
  const box = el.getBoundingClientRect();
  const seen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
  return seen > 0 && seen >= Math.min(box.height, window.innerHeight) * THRESHOLD;
}

function finish(el: HTMLElement) {
  el.removeAttribute(ATTR);
  el.style.removeProperty('--reveal-slant');
}

function open(el: HTMLElement) {
  if (el.getAttribute(ATTR) !== 'armed') return;
  if (performance.now() < SETTLE_MS) {
    finish(el);
    return;
  }
  el.style.setProperty('--reveal-slant', `${Math.ceil(el.offsetHeight * SLANT)}px`);
  // One frame with the slant in place, then the curtain moves.
  requestAnimationFrame(() => {
    el.setAttribute(ATTR, 'opening');
    const timer = window.setTimeout(() => finish(el), DONE_MS);
    el.addEventListener('transitionend', function done(e) {
      if (e.target !== el) return;
      el.removeEventListener('transitionend', done);
      window.clearTimeout(timer);
      finish(el);
    });
  });
}

/*
 * Armed blocks are checked on scroll and resize, once a frame. Not IntersectionObserver: Chrome counts
 * the block's own clip-path, so a block behind the closed curtain never "intersects".
 */
const armed = new Set<HTMLElement>();
let frame = 0;

function stop(el: HTMLElement) {
  armed.delete(el);
  if (armed.size > 0) return;
  window.removeEventListener('scroll', schedule);
  window.removeEventListener('resize', schedule);
}

/** Right after loading any block on screen, even a sliver of it, opens at once (see SETTLE_MS). */
function due(el: HTMLElement): boolean {
  if (performance.now() < SETTLE_MS) return onScreen(el);
  return seenEnough(el);
}

function check() {
  frame = 0;
  for (const el of [...armed]) {
    if (!due(el)) continue;
    stop(el);
    open(el);
  }
}

function schedule() {
  if (frame === 0) frame = requestAnimationFrame(check);
}

/**
 * Watches a block; returns the function that stops. A block on screen already (the first paint, a
 * reload in the middle of the page) or a visitor who asked to reduce motion gets no curtain.
 */
export function watchReveal(el: HTMLElement): () => void {
  if (reduced() || onScreen(el)) return () => undefined;
  el.setAttribute(ATTR, 'armed');
  if (armed.size === 0) {
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
  }
  armed.add(el);
  // The browser may put the page back where it was before the first scroll event.
  schedule();
  // The keyboard must not land under the curtain.
  const onFocus = () => {
    stop(el);
    finish(el);
  };
  el.addEventListener('focusin', onFocus);
  return () => {
    stop(el);
    el.removeEventListener('focusin', onFocus);
    finish(el);
  };
}

/** Ref callback for a block (React 19 runs the returned cleanup on unmount); runs before the paint. */
export function revealRef(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined;
  return watchReveal(el);
}
