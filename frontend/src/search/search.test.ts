import { describe, expect, it } from 'vitest';
import { searchModels, words } from './search';

const brands = [
  { id: 'a', name: 'Apple' },
  { id: 'x', name: 'Xiaomi' },
  { id: 's', name: 'Samsung' },
];

function model(id: string, name: string, brandId: string, aliases: string[] = []) {
  return { id, slug: id, name, brandId, aliases };
}

const models = [
  model('i13', 'iPhone 13', 'a'),
  model('i13p', 'iPhone 13 Pro', 'a'),
  model('i13pm', 'iPhone 13 Pro Max', 'a'),
  model('rn13', 'Redmi Note 13', 'x'),
  model('a54', 'Galaxy A54', 's', ['SM-A546']),
  model('a55', 'Galaxy A55', 's'),
];

const names = (text: string) => searchModels(text, models, brands).map((m) => m.id);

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
});
