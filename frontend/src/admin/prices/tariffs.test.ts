import { describe, expect, it } from 'vitest';
import type { TariffSheet } from './catalogApi';
import { BAD_PRICE, changedCount, draftsOf, hasBadInput, hasChanges, parsePrice, updateOf } from './tariffs';

const sheet: TariffSheet = {
  modelId: 'm1',
  modelName: 'iPhone 13',
  brandName: 'Apple',
  slug: 'apple-iphone-13',
  rows: [
    {
      serviceId: 's1',
      serviceName: 'Screen',
      serviceVisible: true,
      priceRub: 3000,
      fromPrice: false,
      durationMinutes: 20,
      version: 2,
    },
    {
      serviceId: 's2',
      serviceName: 'Battery',
      serviceVisible: true,
      priceRub: null,
      fromPrice: false,
      durationMinutes: null,
      version: null,
    },
  ],
};

describe('prices table', () => {
  it('reads prices with spaces, empty as "on request", refuses text and negatives', () => {
    expect(parsePrice('4 990')).toBe(4990);
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('-5')).toBe(BAD_PRICE);
    expect(parsePrice('abc')).toBe(BAD_PRICE);
    expect(parsePrice('1000001')).toBe(BAD_PRICE);
    expect(hasBadInput([{ price: '12x', from: false, duration: '' }])).toBe(true);
    expect(hasBadInput([{ price: '100', from: false, duration: '0' }])).toBe(true);
    expect(hasBadInput([{ price: '100', from: false, duration: '0,5' }])).toBe(false);
    // "From" alone means nothing: it needs a price.
    expect(hasBadInput([{ price: '', from: true, duration: '' }])).toBe(true);
    expect(hasBadInput([{ price: '2500', from: true, duration: '' }])).toBe(false);
  });

  it('sends every row with its version and the time in minutes', () => {
    const drafts = draftsOf(sheet);
    // 20 minutes read back as "0,33" hours is still no change.
    expect(drafts[0].duration).toBe('0,33');
    expect(hasChanges(sheet, drafts)).toBe(false);
    drafts[0] = { ...drafts[0], price: '4990', from: true };
    drafts[1] = { ...drafts[1], duration: ' 0,5 ' };
    expect(hasChanges(sheet, drafts)).toBe(true);
    expect(updateOf(sheet, drafts).rows).toEqual([
      { serviceId: 's1', priceRub: 4990, fromPrice: true, durationMinutes: 20, version: 2 },
      { serviceId: 's2', priceRub: null, fromPrice: false, durationMinutes: 30, version: null },
    ]);
  });

  it('counts the changed rows for the save button', () => {
    const drafts = draftsOf(sheet);
    expect(changedCount(sheet, drafts)).toBe(0);
    drafts[1] = { ...drafts[1], price: '900' };
    drafts[0] = { ...drafts[0], duration: '0,33' };
    expect(changedCount(sheet, drafts)).toBe(1);
  });
});
