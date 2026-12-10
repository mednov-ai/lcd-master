import { describe, expect, it } from 'vitest';
import { filterWords, joinSpellings, parseSpellings, spellingsError, type SearchWordView } from './searchWords';

const word = (w: string, spellings: string[]): SearchWordView => ({
  id: w,
  word: w,
  spellings,
  edited: false,
  models: 1,
  version: 0,
});

const list = [word('xiaomi', ['\u0441\u044f\u043e\u043c\u0438', '\u0448\u0430\u043e\u043c\u0438']), word('galaxy', ['\u0433\u0430\u043b\u0430\u043a\u0441\u0438']), word('hot', ['\u0445\u043e\u0442'])];

describe('search words tab', () => {
  it('splits and joins spellings by semicolons, dropping empty parts', () => {
    expect(parseSpellings(' \u0441\u044f\u043e\u043c\u0438;; \u0448\u0430\u043e\u043c\u0438 ;')).toEqual(['\u0441\u044f\u043e\u043c\u0438', '\u0448\u0430\u043e\u043c\u0438']);
    expect(joinSpellings(['\u0441\u044f\u043e\u043c\u0438', '\u0448\u0430\u043e\u043c\u0438'])).toBe('\u0441\u044f\u043e\u043c\u0438; \u0448\u0430\u043e\u043c\u0438');
  });

  it('filters by the Latin word or a spelling, case and the e letters ignored', () => {
    expect(filterWords(list, 'GAL').map((w) => w.word)).toEqual(['galaxy']);
    expect(filterWords(list, '\u0428\u0410\u041e').map((w) => w.word)).toEqual(['xiaomi']);
    expect(filterWords(list, '  ')).toHaveLength(3);
  });

  it('shows the first error of any spelling at the field', () => {
    expect(spellingsError({ 'spellings[1]': 'bad', version: 'x' })).toBe('bad');
    expect(spellingsError({ version: 'x' })).toBeUndefined();
  });
});
