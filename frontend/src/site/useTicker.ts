import { useEffect, useRef, type RefObject } from 'react';

/** Drift of the strip, px per second: slow enough to read a card on the way. */
const SPEED_PX_S = 30;
/** After the visitor drags, presses an arrow, hovers or tabs in, the strip waits this long. */
const RESUME_MS = 2500;
/** An arrow moves the strip by one card over this time. */
const GLIDE_MS = 420;
/** A long frame (a background tab coming back) moves the strip no further than this. */
const MAX_FRAME_MS = 100;
/** A press that moves less than this is a click on a link, not a drag. */
const DRAG_PX = 5;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Width of one set of cards: from the first card to its twin in the second set. */
function loopWidth(track: HTMLElement): number {
  const first = track.querySelector<HTMLElement>('.rv');
  const twin = track.querySelector<HTMLElement>('.rv--copy');
  return first && twin ? twin.offsetLeft - first.offsetLeft : 0;
}

/** One card and the gap after it. */
function cardStep(track: HTMLElement): number {
  const card = track.querySelector<HTMLElement>('.rv');
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  return card ? card.offsetWidth + gap : 0;
}

interface Drag {
  x: number;
  from: number;
  moved: boolean;
}

/** Lets the visitor drag the strip with a finger or the mouse; a real drag swallows the click. */
function attachDrag(view: HTMLElement, pos: { current: number }, hold: () => void): () => void {
  let drag: Drag | null = null;
  let swallow = false;
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, from: pos.current, moved: false };
    hold();
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < DRAG_PX) return;
    drag.moved = true;
    pos.current = drag.from - dx;
    hold();
  };
  const up = () => {
    swallow = drag?.moved ?? false;
    drag = null;
  };
  const click = (e: MouseEvent) => {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  };
  view.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  view.addEventListener('click', click, true);
  return () => {
    view.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    view.removeEventListener('click', click, true);
  };
}

export interface Ticker {
  /** Moves the strip by one card: 1 forward (to the left), -1 back. */
  nudge: (direction: number) => void;
}

/**
 * Moves the review strip from right to left by itself, round and round: the track holds its cards
 * twice and is shifted by a transform (smooth to a fraction of a pixel) modulo one set, so the end
 * flows into the start. Stops under the mouse, while dragged, while off screen or in a hidden tab,
 * and for a while after the visitor touches it. [on] is false with reduced motion or when all cards fit.
 */
export function useTicker(
  view: RefObject<HTMLElement | null>,
  track: RefObject<HTMLElement | null>,
  on: boolean,
): Ticker {
  const pos = useRef(0);
  const holdUntil = useRef(0);
  const glide = useRef<{ from: number; to: number; start: number } | null>(null);
  const nudge = (direction: number) => {
    const el = track.current;
    if (!el) return;
    // The visitor moves the strip: it waits before drifting again.
    holdUntil.current = performance.now() + RESUME_MS;
    glide.current = {
      from: pos.current,
      to: pos.current + direction * cardStep(el),
      start: performance.now(),
    };
  };

  useEffect(() => {
    const box = view.current;
    const el = track.current;
    if (!box || !el || !on || reducedMotion()) return;
    const hold = () => {
      holdUntil.current = performance.now() + RESUME_MS;
    };
    let frame = 0;
    let last = 0;
    let visible = false;
    let hovered = false;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = last ? Math.min(now - last, MAX_FRAME_MS) : 0;
      last = now;
      const g = glide.current;
      if (g) {
        const t = Math.min((now - g.start) / GLIDE_MS, 1);
        pos.current = g.from + (g.to - g.from) * easeOut(t);
        if (t === 1) glide.current = null;
      } else if (visible && !hovered && !document.hidden && now >= holdUntil.current) {
        pos.current += (SPEED_PX_S * elapsed) / 1000;
      }
      const loop = loopWidth(el);
      const x = loop > 0 ? ((pos.current % loop) + loop) % loop : 0;
      el.style.transform = `translateX(${-x}px)`;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(box);
    const enter = (e: PointerEvent) => {
      hovered = e.pointerType === 'mouse';
    };
    const leave = () => {
      hovered = false;
    };
    box.addEventListener('pointerenter', enter);
    box.addEventListener('pointerleave', leave);
    box.addEventListener('focusin', hold);
    const detachDrag = attachDrag(box, pos, hold);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      box.removeEventListener('pointerenter', enter);
      box.removeEventListener('pointerleave', leave);
      box.removeEventListener('focusin', hold);
      detachDrag();
      el.style.transform = '';
    };
  }, [view, track, on]);

  return { nudge };
}
