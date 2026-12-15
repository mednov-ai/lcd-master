import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTLE_MS, watchReveal } from './reveal';

/** specs/brand-style "Motion on the site": the slanted curtain of the blocks below the first screen. */

let top = 0;

/** The page scrolls so that the block comes to the middle of the screen. */
function show() {
  top = 100;
  window.dispatchEvent(new Event('scroll'));
}

function block(at: number): HTMLElement {
  top = at;
  const el = document.createElement('section');
  el.getBoundingClientRect = () => ({ top, bottom: top + 400, height: 400 }) as DOMRect;
  document.body.appendChild(el);
  return el;
}

function motion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce') }));
}

describe('reveal', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      run(0);
      return 0;
    });
    vi.spyOn(performance, 'now').mockReturnValue(SETTLE_MS + 1000);
    motion(false);
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('hides a block below the screen and opens it when it comes on screen', () => {
    const el = block(window.innerHeight + 200);
    const stop = watchReveal(el);
    expect(el.dataset.reveal).toBe('armed');
    window.dispatchEvent(new Event('scroll'));
    expect(el.dataset.reveal).toBe('armed');
    show();
    expect(el.dataset.reveal).toBe('opening');
    el.dispatchEvent(new Event('transitionend'));
    expect(el.dataset.reveal).toBeUndefined();
    stop();
  });

  it('leaves a block on screen as it is', () => {
    const el = block(100);
    watchReveal(el);
    expect(el.dataset.reveal).toBeUndefined();
  });

  it('arms nothing when the visitor asked to reduce motion', () => {
    motion(true);
    const el = block(window.innerHeight + 200);
    watchReveal(el);
    expect(el.dataset.reveal).toBeUndefined();
  });

  it('opens at once when the browser puts the page back right after loading', () => {
    vi.spyOn(performance, 'now').mockReturnValue(SETTLE_MS - 500);
    const el = block(window.innerHeight + 200);
    watchReveal(el);
    show();
    expect(el.dataset.reveal).toBeUndefined();
  });

  it('opens at once when the focus comes into the block', () => {
    const el = block(window.innerHeight + 200);
    watchReveal(el);
    el.dispatchEvent(new FocusEvent('focusin'));
    expect(el.dataset.reveal).toBeUndefined();
  });
});
