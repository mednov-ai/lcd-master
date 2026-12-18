import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { readChoice, resolveTheme, THEME_COLOR, THEME_KEY } from './theme';

/** The script in index.html sets the theme before the first paint; it must agree with theme.ts. */
const html = readFileSync(join(__dirname, '..', '..', '..', 'index.html'), 'utf8');
const code = /<script>([\s\S]*?)<\/script>/.exec(html)![1];

function run(base: string, path: string, saved: string | null, systemDark: boolean) {
  const storage = { getItem: (key: string) => (key === THEME_KEY ? saved : null) };
  const media = () => ({ matches: systemDark });
  const script = new Function('location', 'localStorage', 'matchMedia', code.replaceAll('%BASE_URL%', base));
  script({ pathname: path }, storage, media);
}

describe('theme script of index.html', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">';
    localStorage.clear();
  });

  it('agrees with theme.ts for every choice and system mode', () => {
    for (const saved of [null, 'light', 'dark', 'auto', 'purple']) {
      for (const dark of [false, true]) {
        run('/lcd/', '/lcd/admin/orders', saved, dark);
        if (saved !== null) localStorage.setItem(THEME_KEY, saved);
        else localStorage.removeItem(THEME_KEY);
        const expected = resolveTheme(readChoice(), dark);
        expect(document.documentElement.dataset.theme, `${saved} ${dark}`).toBe(expected);
        expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
          THEME_COLOR[expected],
        );
      }
    }
  });

  it('works for a site at the root too', () => {
    run('/', '/admin', 'dark', false);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('leaves the site alone', () => {
    run('/lcd/', '/lcd/', 'dark', true);
    run('/lcd/', '/lcd/o/abc', 'dark', true);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });
});
