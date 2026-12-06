import { describe, expect, it } from 'vitest';
import { exampleAt, favoriteModels } from './example';

const model = (slug: string) => ({ id: slug, slug, name: slug, brandId: 'b', aliases: [] });

describe('example model', () => {
  it('takes visible favorites in order and skips hidden ones', () => {
    const catalog = { brands: [], models: [model('a'), model('b')], favorites: ['b', 'hidden', 'a'] };
    expect(favoriteModels(catalog).map((m) => m.slug)).toEqual(['b', 'a']);
  });

  it('spreads the seed over the list and has no example for an empty one', () => {
    const list = [model('a'), model('b'), model('c')];
    expect(exampleAt(list, 0)?.slug).toBe('a');
    expect(exampleAt(list, 0.5)?.slug).toBe('b');
    expect(exampleAt(list, 0.9999)?.slug).toBe('c');
    expect(exampleAt([], 0.5)).toBeUndefined();
  });
});
