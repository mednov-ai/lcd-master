import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** specs/brand-style: one main button shimmers at a time, and none off screen. */

type Callback = (entries: IntersectionObserverEntry[]) => void;
let seen: Callback = () => undefined;

class FakeObserver {
  constructor(callback: Callback) {
    seen = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

function show(target: HTMLElement, isIntersecting: boolean) {
  seen([{ target, isIntersecting } as unknown as IntersectionObserverEntry]);
}

function button(): HTMLElement {
  const el = document.createElement('a');
  document.body.appendChild(el);
  return el;
}

describe('shimmer', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    document.body.innerHTML = '';
  });

  afterEach(() => vi.unstubAllGlobals());

  it('rests a button until it is on screen', async () => {
    const { watchShimmer } = await import('./shimmer');
    const book = button();
    watchShimmer(book);
    expect(book.hasAttribute('data-rest')).toBe(true);
    show(book, true);
    expect(book.hasAttribute('data-rest')).toBe(false);
    show(book, false);
    expect(book.hasAttribute('data-rest')).toBe(true);
  });

  it('lets only the first button on screen shimmer', async () => {
    const { watchShimmer } = await import('./shimmer');
    const panel = button();
    const dock = button();
    watchShimmer(dock);
    watchShimmer(panel);
    show(panel, true);
    show(dock, true);
    expect(panel.hasAttribute('data-rest')).toBe(false);
    expect(dock.hasAttribute('data-rest')).toBe(true);

    show(panel, false);
    expect(dock.hasAttribute('data-rest')).toBe(false);
  });

  it('hands the shimmer over when a button goes away', async () => {
    const { watchShimmer } = await import('./shimmer');
    const panel = button();
    const dock = button();
    const stop = watchShimmer(panel);
    watchShimmer(dock);
    show(panel, true);
    show(dock, true);
    stop();
    expect(dock.hasAttribute('data-rest')).toBe(false);
  });
});
