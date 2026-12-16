import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNarrow } from './useNarrow';

function fakeMedia(initial: boolean) {
  const listeners = new Set<() => void>();
  const media = {
    matches: initial,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => media);
  return {
    set(matches: boolean) {
      media.matches = matches;
      for (const listener of listeners) listener();
    },
  };
}

describe('useNarrow', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows the width of the window', () => {
    const media = fakeMedia(true);
    const { result } = renderHook(() => useNarrow());
    expect(result.current).toBe(true);
    act(() => media.set(false));
    expect(result.current).toBe(false);
  });
});
