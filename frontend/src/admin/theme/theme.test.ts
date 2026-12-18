import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readChoice,
  resetThemeForTests,
  resolveTheme,
  setThemeChoice,
  THEME_KEY,
  useThemeChoice,
  useThemeSync,
} from './theme';

function fakeSystem(dark: boolean) {
  const listeners = new Set<() => void>();
  const media = {
    matches: dark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => media);
  return {
    set(next: boolean) {
      media.matches = next;
      for (const listener of listeners) listener();
    },
    listeners,
  };
}

const theme = () => document.documentElement.dataset.theme;

describe('admin theme', () => {
  beforeEach(() => {
    localStorage.clear();
    resetThemeForTests();
    delete document.documentElement.dataset.theme;
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">';
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is auto by default and for anything unknown', () => {
    expect(readChoice()).toBe('auto');
    localStorage.setItem(THEME_KEY, 'purple');
    expect(readChoice()).toBe('auto');
    localStorage.setItem(THEME_KEY, 'dark');
    expect(readChoice()).toBe('dark');
  });

  it('follows the system only in auto', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('keeps the choice on the device and puts it on the page and the browser bar', () => {
    fakeSystem(false);
    setThemeChoice('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(theme()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#11161d');
  });

  it('switches at once when the system does, in auto', () => {
    const system = fakeSystem(false);
    renderHook(() => useThemeSync());
    expect(theme()).toBe('light');
    act(() => system.set(true));
    expect(theme()).toBe('dark');
  });

  it('ignores the system after an explicit choice and listens again in auto', () => {
    const system = fakeSystem(false);
    const { result } = renderHook(() => {
      useThemeSync();
      return useThemeChoice();
    });
    act(() => result.current[1]('light'));
    expect(system.listeners.size).toBe(0);
    act(() => system.set(true));
    expect(theme()).toBe('light');
    act(() => result.current[1]('auto'));
    expect(theme()).toBe('dark');
    expect(result.current[0]).toBe('auto');
  });
});
