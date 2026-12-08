import { describe, expect, it } from 'vitest';
import {
  badCells,
  changedCount,
  keepDrafts,
  updateOf,
  withDraft,
  type BrandPriceGrid,
  type Drafts,
} from './gridModel';

const grid: BrandPriceGrid = {
  brandId: 'apple',
  brandName: 'Apple',
  groups: [
    {
      deviceType: 'PHONE',
      services: [
        { id: 'screen', name: 'Screen' },
        { id: 'battery', name: 'Battery' },
      ],
      models: [
        {
          id: 'i13',
          name: 'iPhone 13',
          visible: true,
          cells: [
            { serviceId: 'screen', priceRub: 4990, fromPrice: false, version: 3 },
            { serviceId: 'battery', priceRub: null, fromPrice: false, version: null },
          ],
        },
        {
          id: 'i14',
          name: 'iPhone 14',
          visible: true,
          cells: [
            { serviceId: 'screen', priceRub: 5990, fromPrice: false, version: 1 },
            { serviceId: 'battery', priceRub: 2500, fromPrice: false, version: 7 },
          ],
        },
      ],
    },
  ],
};

const [i13, i14] = grid.groups[0].models;
const none: Drafts = new Map();

describe('brand price grid drafts', () => {
  it('send only the changed cells, each with the version it was read with', () => {
    let drafts = withDraft(none, 'i13', i13.cells[0], '5 500');
    drafts = withDraft(drafts, 'i13', i13.cells[1], '1990');
    drafts = withDraft(drafts, 'i14', i14.cells[0], '5990');
    expect(changedCount(grid, drafts)).toBe(2);
    expect(updateOf(grid, drafts).cells).toEqual([
      { modelId: 'i13', serviceId: 'screen', priceRub: 5500, fromPrice: false, version: 3 },
      { modelId: 'i13', serviceId: 'battery', priceRub: 1990, fromPrice: false, version: null },
    ]);
  });

  it('an emptied cell becomes "on request"', () => {
    const drafts = withDraft(none, 'i14', i14.cells[1], '');
    expect(updateOf(grid, drafts).cells).toEqual([
      { modelId: 'i14', serviceId: 'battery', priceRub: null, fromPrice: false, version: 7 },
    ]);
  });

  it('typing the stored price back removes the draft', () => {
    const typed = withDraft(none, 'i14', i14.cells[0], '6000');
    const back = withDraft(typed, 'i14', i14.cells[0], '5990');
    expect(back.size).toBe(0);
  });

  it('text instead of a price is a bad cell and is never sent as a price', () => {
    const drafts = withDraft(none, 'i13', i13.cells[0], 'expensive');
    expect(badCells(grid, drafts).map((p) => p.model.name)).toEqual(['iPhone 13']);
    expect(changedCount(grid, drafts)).toBe(1);
  });

  it('after a refresh the drafts that still differ stay, the rest go', () => {
    let drafts = withDraft(none, 'i13', i13.cells[0], '5500');
    drafts = withDraft(drafts, 'i14', i14.cells[0], '7000');
    // Meanwhile someone else saved 7000 for iPhone 14.
    const fresh: BrandPriceGrid = structuredClone(grid);
    fresh.groups[0].models[1].cells[0] = { serviceId: 'screen', priceRub: 7000, fromPrice: false, version: 2 };
    const kept = keepDrafts(fresh, drafts);
    expect([...kept.entries()]).toEqual([['i13:screen', '5500']]);
  });
});
