import { describe, expect, it } from 'vitest';
import { marksOf, queryReady, searchModels, words, type SearchCatalog } from './search';

function model(id: string, name: string, brandId: string, aliases: string[] = []) {
  return { id, slug: id, name, brandId, aliases };
}

/** Russian spellings as the server gives them with the catalog; "nothing" was edited by the administrator. */
const catalog: SearchCatalog = {
  brands: [
    { id: 'a', name: 'Apple' },
    { id: 'x', name: 'Xiaomi' },
    { id: 's', name: 'Samsung' },
    { id: 'i', name: 'Infinix' },
    { id: 'n', name: 'Nothing' },
  ],
  models: [
    model('i13', 'iPhone 13', 'a'),
    model('i13p', 'iPhone 13 Pro', 'a'),
    model('i13pm', 'iPhone 13 Pro Max', 'a'),
    model('ise', 'iPhone SE', 'a'),
    model('rn13', 'Redmi Note 13', 'x'),
    model('a54', 'Galaxy A54', 's', ['SM-A546']),
    model('a55', 'Galaxy A55', 's'),
    model('hot30', 'Hot 30', 'i'),
    model('np2', 'Phone 2', 'n'),
  ],
  spellings: {
    apple: ['\u044d\u043f\u043b'],
    iphone: ['\u0430\u0439\u0444\u043e\u043d', '\u0438\u0444\u043e\u043d'],
    pro: ['\u043f\u0440\u043e'],
    max: ['\u043c\u0430\u043a\u0441'],
    se: ['\u0441\u0435'],
    xiaomi: ['\u0441\u044f\u043e\u043c\u0438', '\u043a\u0441\u0438\u043e\u043c\u0438', '\u0448\u0430\u043e\u043c\u0438'],
    redmi: ['\u0440\u0435\u0434\u043c\u0438'],
    note: ['\u043d\u043e\u0443\u0442', '\u043d\u043e\u0442'],
    samsung: ['\u0441\u0430\u043c\u0441\u0443\u043d\u0433'],
    galaxy: ['\u0433\u0430\u043b\u0430\u043a\u0441\u0438', '\u0433\u044d\u043b\u0430\u043a\u0441\u0438'],
    infinix: ['\u0438\u043d\u0444\u0438\u043d\u0438\u043a\u0441'],
    hot: ['\u0445\u043e\u0442'],
    nothing: ['\u043d\u0430\u0444\u0438\u043d\u0433'],
    phone: ['\u0444\u043e\u043d'],
  },
};

const names = (text: string) => searchModels(text, catalog).map((m) => m.id);

describe('model search', () => {
  it('understands Russian words for brands and versions', () => {
    expect(names('\u0430\u0439\u0444\u043e\u043d 13 \u043f\u0440\u043e')[0]).toBe('i13p');
    expect(names('\u0440\u0435\u0434\u043c\u0438 \u043d\u043e\u0443\u0442 13')[0]).toBe('rn13');
  });

  it('finds short forms and the shortest name first', () => {
    expect(names('13 pro')).toEqual(['i13p', 'i13pm']);
    expect(names('iphone 13')[0]).toBe('i13');
    expect(names('13pro')[0]).toBe('i13p');
  });

  it('forgives one wrong letter in a long word and finds aliases', () => {
    expect(names('galaxi a54')).toEqual(['a54']);
    expect(names('iphnoe 13')[0]).toBe('i13');
    expect(names('sm-a546')).toEqual(['a54']);
  });

  it('reads a Russian letter that looks like a Latin one inside a model code', () => {
    // "samsung a55" typed with the Russian "a" and the Russian brand word
    expect(names('\u0441\u0430\u043c\u0441\u0443\u043d\u0433 \u043055')).toEqual(['a55']);
    expect(names('\u043055')).toEqual(['a55']);
  });

  it('gives nothing for an empty query or unknown words', () => {
    expect(names('  ')).toEqual([]);
    expect(names('nokia 3310')).toEqual([]);
  });

  it('splits digits from letters and treats the two Russian e letters alike', () => {
    expect(words('13Pro')).toEqual(['13', 'pro']);
    expect(words('\u0451\u0436')).toEqual(words('\u0435\u0436'));
  });

  it('starts suggestions from the second character', () => {
    expect(queryReady('\u0441')).toBe(false);
    expect(queryReady(' \u0441 ')).toBe(false);
    expect(names('\u0441')).toEqual([]);
    expect(queryReady('\u0441\u0430')).toBe(true);
    expect(names('\u0441\u0430')).toEqual(['a54', 'a55']);
    expect(names('13')).toEqual(['i13', 'i13p', 'rn13', 'i13pm']);
  });

  it('finds a Russian beginning of a brand or model word', () => {
    expect(names('\u0441\u044f\u043e\u043c \u0440\u0435\u0434')).toEqual(['rn13']);
    expect(names('\u0433\u0430\u043b')).toEqual(['a54', 'a55']);
    expect(names('\u0433\u044d\u043b\u0430\u043a\u0441\u0438 \u043055')).toEqual(['a55']);
  });

  it('understands every common spelling of one brand', () => {
    for (const text of ['\u0448\u0430\u043e\u043c\u0438', '\u043a\u0441\u0438\u043e\u043c\u0438', '\u0441\u044f\u043e\u043c\u0438']) expect(names(text)).toEqual(['rn13']);
  });

  it('finds a brand added in the admin and a spelling the administrator edited', () => {
    expect(names('\u0438\u043d\u0444\u0438\u043d\u0438\u043a\u0441 \u0445\u043e\u0442')).toEqual(['hot30']);
    expect(names('\u043d\u0430\u0444\u0438\u043d\u0433')).toEqual(['np2']);
  });

  it('forgives one wrong letter in a Russian word', () => {
    expect(names('\u0441\u0430\u043c\u0441\u0443\u0433 \u043055')).toEqual(['a55']);
  });

  it('reads a short Russian word both as a word and as a model code', () => {
    expect(names('\u0430\u0439\u0444\u043e\u043d \u0441\u0435')).toEqual(['ise']);
  });

  it('marks the Latin word a Russian beginning stands for', () => {
    expect(marksOf('\u0441\u0430\u043c a5', catalog)).toEqual(expect.arrayContaining(['samsung', 'a']));
  });
});
