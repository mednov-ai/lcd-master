import { describe, expect, it } from 'vitest';
import privacy from './privacy.json';

/** specs/privacy-policy: the policy is the one of the Lastochka project without its name and its operator. */

/** Blocks in the source (Lastochka, frontend/app/content/legal-documents.json, "privacy"). */
const SOURCE_BLOCKS = 80;

// Written as escapes: code files carry no Cyrillic (AGENTS.md).
const FOREIGN = [
  '\u041b\u0430\u0441\u0442\u043e\u0447\u043a',
  '\u0410\u0440\u0443\u0442\u044e\u043d\u044f\u043d',
  '\u041f\u0430\u0440\u0433\u0435\u0432',
  'lastochka',
  '310208141439',
  '326310000040332',
];

describe('privacy policy', () => {
  it('keeps every block of the source', () => {
    expect(privacy).toHaveLength(SOURCE_BLOCKS);
    expect(new Set(privacy.map((block) => block.type))).toEqual(
      new Set(['paragraph', 'heading', 'item', 'stub']),
    );
  });

  it('has a stub in place of the operator details', () => {
    expect(privacy.filter((block) => block.type === 'stub')).toHaveLength(1);
  });

  it('carries neither the name of Lastochka nor its operator', () => {
    const text = privacy
      .map((block) => block.text)
      .join('\n')
      .toLowerCase();
    for (const word of FOREIGN) expect(text).not.toContain(word.toLowerCase());
  });
});
