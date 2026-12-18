import { useEffect, useSyncExternalStore } from 'react';

/**
 * Admin theme (specs/admin-theme): light, dark or auto (follows the system), chosen per device.
 * The small script in index.html does the same before the first paint; keep the two in step
 * (themeScript.test.ts runs both on the same inputs).
 */
export const THEME_KEY = 'lcd.admin.theme';
export const THEME_CHOICES = ['light', 'dark', 'auto'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = 'light' | 'dark';

export const DEFAULT_CHOICE: ThemeChoice = 'auto';
export const DARK_QUERY = '(prefers-color-scheme: dark)';
/** Browser bar colour: the page ground of each theme (base.css --w, dark.css --bg). */
export const THEME_COLOR: Record<Theme, string> = { light: '#ffffff', dark: '#11161d' };

function isChoice(value: string | null): value is ThemeChoice {
  return value !== null && (THEME_CHOICES as readonly string[]).includes(value);
}

/** The saved choice; anything unknown or an unavailable storage means auto. */
export function readChoice(): ThemeChoice {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return isChoice(saved) ? saved : DEFAULT_CHOICE;
  } catch {
    return DEFAULT_CHOICE;
  }
}

function saveChoice(choice: ThemeChoice): void {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode of an old Safari: the choice lives until the page is reloaded.
  }
}

export function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

export function resolveTheme(choice: ThemeChoice, dark: boolean): Theme {
  if (choice === 'auto') return dark ? 'dark' : 'light';
  return choice;
}

/** Puts the theme on <html> and on the browser bar. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
}

let current: ThemeChoice | undefined;
const listeners = new Set<() => void>();

function choice(): ThemeChoice {
  if (current === undefined) current = readChoice();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setThemeChoice(next: ThemeChoice): void {
  current = next;
  saveChoice(next);
  applyTheme(resolveTheme(next, systemDark()));
  for (const listener of listeners) listener();
}

/** Forgets the remembered choice (tests). */
export function resetThemeForTests(): void {
  current = undefined;
}

/** The current choice and a way to change it; every switch on the page shows the same value. */
export function useThemeChoice(): [ThemeChoice, (next: ThemeChoice) => void] {
  return [useSyncExternalStore(subscribe, choice), setThemeChoice];
}

/** Keeps <html> in the chosen theme while the admin is open; in auto it follows the system at once. */
export function useThemeSync(): void {
  const selected = useSyncExternalStore(subscribe, choice);
  useEffect(() => {
    applyTheme(resolveTheme(selected, systemDark()));
    if (selected !== 'auto' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(DARK_QUERY);
    const change = () => applyTheme(resolveTheme('auto', media.matches));
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, [selected]);
}
