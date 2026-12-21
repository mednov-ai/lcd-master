import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One scale of motion (specs/site-motion): durations and curves live in motion.css as variables, the other
 * styles only name them. A new animation with its own numbers fails here; add a variable instead.
 */
const SRC = join(__dirname, '..');
/** The scale itself, and the logo: its "filling" loader has a cycle of its own (AGENTS.md "Brand"). */
const ALLOWED = ['ui/motion.css', 'ui/lcd-logo.css'];

function css(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...css(path));
    else if (name.endsWith('.css')) out.push(path);
  }
  return out;
}

/** A time written in digits (but not a plain zero), a curve in digits, or a named curve. */
const DIRECT =
  /(?<![\w.-])(?!0m?s\b)\d*\.?\d+m?s\b|cubic-bezier\(|(?<![\w-])ease(-in|-out|-in-out)?(?![\w-])/;

describe('motion scale', () => {
  it('styles take durations and curves from the variables of motion.css', () => {
    const files = css(SRC).filter((path) => !ALLOWED.some((allowed) => path.endsWith(allowed)));
    const offenders = files.flatMap((path) =>
      readFileSync(path, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''))
        .split('\n')
        .filter((line) => DIRECT.test(line))
        .map((line) => `${path.slice(SRC.length)}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });

  it('the scale itself is found by the check', () => {
    expect(DIRECT.test('transition: opacity 200ms ease-out;')).toBe(true);
    expect(DIRECT.test('animation: rise 0.3s var(--ease-out);')).toBe(true);
    expect(DIRECT.test('transition: opacity var(--t-fast) var(--ease-out) 0s;')).toBe(false);
    expect(DIRECT.test('background: linear-gradient(var(--a), var(--b));')).toBe(false);
  });
});
