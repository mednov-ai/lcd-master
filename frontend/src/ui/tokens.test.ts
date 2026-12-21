import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Brand tokens of the gloss logo (specs/brand-style): contrast and no leftovers of the old flat logo. */
const ROOT = join(__dirname, '..', '..');
const base = readFileSync(join(ROOT, 'src/ui/base.css'), 'utf8');

function token(name: string): string {
  const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(base);
  if (!found) throw new Error(`no token --${name}`);
  return found[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...files(path));
    else if (/\.(css|tsx?|svg|html)$/.test(name) && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

describe('brand tokens', () => {
  it('keep text readable: 4.5:1 or more', () => {
    const white = '#ffffff';
    for (const name of ['ink', 'red', 'red-d', 'muted']) {
      expect(contrast(token(name), white), name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(name), token('soft')), `${name} on soft`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(white, token('red-l')), 'white on the top of a red button').toBeGreaterThanOrEqual(4.5);
    for (const name of ['steel', 'steel-l', 'steel-d']) {
      expect(contrast(white, token(name)), `white on ${name}`).toBeGreaterThanOrEqual(4.5);
    }
    // Text that lies right on the page background stays readable.
    for (const name of ['ink', 'muted', 'red']) {
      expect(contrast(token(name), token('page')), `${name} on the page`).toBeGreaterThanOrEqual(4.5);
    }
    // A focus frame is not text: 3:1 against the steel search field is enough (WCAG 1.4.11).
    expect(contrast(token('steel-ring'), token('steel')), 'focus ring on steel').toBeGreaterThanOrEqual(3);
  });

  it('keep the focus frame and the borders of controls visible: 3:1 or more (WCAG 1.4.11)', () => {
    // --focus-base is --accent-main, the frame on light grounds; --on-accent is the frame on fills.
    expect(base).toMatch(/--focus-base:\s*var\(--accent-main\)/);
    expect(base).toMatch(/--focus:\s*var\(--focus-base\)/);
    for (const ground of ['#ffffff', token('soft'), token('page'), token('line')]) {
      expect(contrast(token('red'), ground), `focus on ${ground}`).toBeGreaterThanOrEqual(3);
    }
    for (const fill of ['red', 'red-l', 'red-d', 'steel', 'steel-l', 'steel-d']) {
      // --on-accent is white.
      expect(contrast('#ffffff', token(fill)), `light focus on ${fill}`).toBeGreaterThanOrEqual(3);
    }
    for (const ground of ['#ffffff', token('soft'), token('page')]) {
      expect(contrast(token('control-line'), ground), `control line on ${ground}`).toBeGreaterThanOrEqual(3);
    }
    // The search field is white: its frame is the dark steel.
    expect(contrast(token('steel'), '#ffffff'), 'search frame').toBeGreaterThanOrEqual(3);
  });

  it('keep the text on the first screen photo readable through the steel shade', () => {
    const top = readFileSync(join(ROOT, 'src/site/top.css'), 'utf8');
    const shade = /--shade:\s*(\d+),\s*(\d+),\s*(\d+)/.exec(top)!.slice(1).map(Number);
    // The text column ends a little past the middle: the shade there, over a white spot of the photo.
    const alpha = Number(/rgba\(var\(--shade\), ([\d.]+)\) 55%/.exec(top)![1]);
    const hex = (c: number) =>
      Math.round(c * alpha + 255 * (1 - alpha))
        .toString(16)
        .padStart(2, '0');
    const worst = `#${shade.map(hex).join('')}`;
    for (const text of ['#ffffff', '#c9d3df', '#aebccc']) {
      expect(contrast(text, worst), `${text} on the shaded photo`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keep the steel accent in base.css only, components use the role tokens', () => {
    const steel = /#(2e3f55|3b5069|202d3e|8fa5c2)\b/i;
    const base = join(ROOT, 'src/ui/base.css');
    const leftovers = files(join(ROOT, 'src')).filter(
      (path) => path !== base && steel.test(readFileSync(path, 'utf8')),
    );
    expect(leftovers).toEqual([]);
  });

  it('are the colors of the gloss logo, not the old flat one', () => {
    const old = /#(d32e36|303136|b8232b)\b/i;
    const sources = [...files(join(ROOT, 'src')), ...files(join(ROOT, 'public')), join(ROOT, 'index.html')];
    const leftovers = sources.filter((path) => old.test(readFileSync(path, 'utf8')));
    expect(leftovers).toEqual([]);
  });
});

describe('form tokens (specs/admin-workspace)', () => {
  it('declare one control height, the label line and the spacing scale', () => {
    for (const name of [
      'control-h',
      'label-line',
      'label-gap',
      'label-h',
      'gap-1',
      'gap-2',
      'gap-3',
      'gap-4',
    ])
      expect(base, `--${name}`).toMatch(new RegExp(`--${name}:`));
  });

  it('give fields, selects, buttons and checks that one height instead of their own numbers', () => {
    const css = ['src/ui/controls.css', 'src/admin/admin.css', 'src/admin/prices/prices.css']
      .map((path) => readFileSync(join(ROOT, path), 'utf8'))
      .join('\n');
    const own = /min-height:\s*(44|46|48)px/;
    const blocks = css
      .split('}')
      .filter(
        (block) => own.test(block) && /field__input|adm-select|adm-price|adm-check\b|\.btn\b/.test(block),
      );
    expect(blocks).toEqual([]);
  });
});

describe('dark admin tokens (specs/admin-theme)', () => {
  const dark = readFileSync(join(ROOT, 'src/admin/theme/dark.css'), 'utf8');
  const value = (name: string) => {
    const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(dark);
    if (!found) throw new Error(`no dark token --${name}`);
    return found[1];
  };

  it('keep text readable: 4.5:1 or more', () => {
    for (const ground of ['bg', 'surface', 'soft']) {
      for (const text of ['ink', 'muted', 'accent-text', 'accent-2-text']) {
        expect(contrast(value(text), value(ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const fill of ['red', 'red-l', 'red-d', 'steel', 'steel-l', 'steel-d']) {
      expect(contrast(value('on-accent'), value(fill)), `on-accent on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(value('stub-ink'), value('stub-bg')), 'stub').toBeGreaterThanOrEqual(4.5);
  });

  it('keep the focus frame and the filled buttons visible on the dark ground', () => {
    expect(contrast(token('steel-ring'), value('surface')), 'focus ring').toBeGreaterThanOrEqual(3);
    for (const ground of ['bg', 'surface', 'soft', 'line']) {
      expect(contrast(value('focus-base'), value(ground)), `focus on ${ground}`).toBeGreaterThanOrEqual(3);
    }
    for (const ground of ['bg', 'surface', 'soft']) {
      expect(
        contrast(value('control-line'), value(ground)),
        `control line on ${ground}`,
      ).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(value('red'), value('bg')), 'burgundy button on the page').toBeGreaterThanOrEqual(1.5);
  });

  it('start the first paint with the same ground as the full palette', () => {
    const first = /:root\[data-theme='dark'\][^{]*\{[^}]*--bg:\s*(#[0-9a-f]{6})/i.exec(base);
    expect(first?.[1]).toBe(value('bg'));
  });
});
