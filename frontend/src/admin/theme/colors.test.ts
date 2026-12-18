import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Admin styles take colours from the roles of base.css, so the dark theme (dark.css) reaches every block
 * (specs/admin-theme). rgba() stays allowed: the lacquer light and shadows are the same in both themes.
 */
const SRC = join(__dirname, '..', '..');
const ALLOWED = ['ui/base.css', 'admin/theme/dark.css', 'admin/receipt/receipt.css', 'ui/lcd-logo.css'];

function css(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...css(path));
    else if (name.endsWith('.css')) out.push(path);
  }
  return out;
}

describe('admin colours', () => {
  it('come from roles, not from hex values or the plain white token', () => {
    const files = [...css(join(SRC, 'admin')), ...css(join(SRC, 'ui'))].filter(
      (path) => !ALLOWED.some((allowed) => path.endsWith(allowed)),
    );
    const direct = /#[0-9a-f]{3,8}\b|var\(--w\)/i;
    const offenders = files.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => direct.test(line))
        .map((line) => `${path.slice(SRC.length)}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});
