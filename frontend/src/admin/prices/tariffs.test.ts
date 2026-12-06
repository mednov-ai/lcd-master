import { describe, expect, it } from 'vitest';
import type { TariffSheet } from './catalogApi';
import { BAD_PRICE, draftsOf, hasBadPrice, hasChanges, parsePrice, shownDemo, updateOf } from './tariffs';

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
      durationText: null,
      demo: true,
      version: 2,
    },
    {
      serviceId: 's2',
      serviceName: 'Battery',
      serviceVisible: true,
      priceRub: null,
      durationText: null,
      demo: false,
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
    expect(hasBadPrice([{ price: '12x', duration: '', demo: false, demoTouched: false }])).toBe(true);
  });

  it('a new price clears the demo mark unless it is ticked again', () => {
    const drafts = draftsOf(sheet);
    expect(shownDemo(sheet.rows[0], drafts[0])).toBe(true);
    const typed = { ...drafts[0], price: '4990' };
    expect(shownDemo(sheet.rows[0], typed)).toBe(false);
    expect(shownDemo(sheet.rows[0], { ...typed, demo: true, demoTouched: true })).toBe(true);
  });

  it('sends every row with its version; the demo flag only when it was clicked', () => {
    const drafts = draftsOf(sheet);
    expect(hasChanges(sheet, drafts)).toBe(false);
    drafts[0] = { ...drafts[0], price: '4990' };
    drafts[1] = { ...drafts[1], duration: ' 1 hour ' };
    expect(hasChanges(sheet, drafts)).toBe(true);
    expect(updateOf(sheet, drafts).rows).toEqual([
      { serviceId: 's1', priceRub: 4990, durationText: null, demo: null, version: 2 },
      { serviceId: 's2', priceRub: null, durationText: '1 hour', demo: null, version: null },
    ]);
  });
});
