import { describe, expect, it } from 'vitest';
import data from './names.json';
import sample from './names.fixture.json';
import { NAME_LIMIT, replaceLastWord, suggestNames } from './suggestNames';

const all = [...data.common, ...data.other];

describe('the list of names', () => {
  it('has no repeats', () => {
    expect(all.filter((name, i) => all.indexOf(name) !== i)).toEqual([]);
  });

  it('holds only Russian spellings with a capital letter', () => {
    const shape = /^(?=\p{Lu})\p{Script=Cyrillic}\p{Ll}+$/u;
    expect(all.filter((name) => !shape.test(name))).toEqual([]);
  });

  it('covers the peoples of the city', () => {
    for (const name of sample.required) expect(all).toContain(name);
  });
});

describe('suggestNames', () => {
  it('waits for the second letter', () => {
    expect(suggestNames('')).toEqual([]);
    expect(suggestNames(sample.oneLetter)).toEqual([]);
  });

  it('matches the beginning in any case', () => {
    expect(suggestNames(sample.prefix)).toContain(sample.found);
    expect(suggestNames(sample.prefixUpper)).toEqual(suggestNames(sample.prefix));
  });

  it('takes the two Russian e letters as one', () => {
    expect(suggestNames(sample.withoutYo)).toContain(sample.yo);
  });

  it('puts common names first and keeps to the limit', () => {
    const found = suggestNames(sample.wide);
    expect(found).toHaveLength(NAME_LIMIT);
    expect(found[0]).toBe(sample.commonFirst);
    for (const name of found) expect(data.common).toContain(name);
  });

  it('completes the name after a surname', () => {
    expect(suggestNames(sample.surname)).toContain(sample.surnameName);
    expect(replaceLastWord(sample.surname, sample.surnameName)).toBe(sample.surnameFull);
  });

  it('is silent after a name: a surname or a patronymic follows', () => {
    expect(suggestNames(sample.afterName)).toEqual([]);
    expect(suggestNames(sample.afterNameSpace)).toEqual([]);
  });

  it('does not offer what is already typed', () => {
    expect(suggestNames(sample.found)).not.toContain(sample.found);
  });
});
