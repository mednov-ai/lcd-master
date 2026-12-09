import { describe, expect, it } from 'vitest';
import { filterGrid, isFiltered, modelCount, normalize, NO_FILTER, serviceChoices } from './gridFilter';
import { withDraft, type BrandPriceGrid, type GridModel } from './gridModel';

function model(id: string, name: string, screen: number | null, battery: number | null): GridModel {
  return {
    id,
    name,
    visible: true,
    cells: [
      { serviceId: 'screen', priceRub: screen, fromPrice: false, version: 1 },
      { serviceId: 'battery', priceRub: battery, fromPrice: false, version: 1 },
    ],
  };
}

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
        model('i13', 'iPhone 13', 4990, null),
        model('i13p', 'iPhone 13 Pro', 6990, 2990),
        model('i13pm', 'iPhone 13 Pro Max', 7990, 2990),
        model('i14', 'iPhone 14', 5990, 2500),
      ],
    },
    {
      deviceType: 'TABLET',
      services: [{ id: 'screen', name: 'Screen' }],
      models: [
        { id: 'ipad', name: 'iPad', visible: true, cells: [{ serviceId: 'screen', fromPrice: false }] },
      ],
    },
  ],
};

const names = (groups: ReturnType<typeof filterGrid>) => groups.flatMap((g) => g.models.map((m) => m.id));

describe('price grid filter', () => {
  it('shows the whole grid without a filter', () => {
    const groups = filterGrid(grid, new Map(), NO_FILTER);
    expect(modelCount(groups)).toBe(5);
    expect(groups[0].cols).toEqual([0, 1]);
    expect(isFiltered(NO_FILTER)).toBe(false);
  });

  it('finds models by every word of the query, in any case and spacing', () => {
    const groups = filterGrid(grid, new Map(), { ...NO_FILTER, query: '  13   PRO ' });
    expect(names(groups)).toEqual(['i13p', 'i13pm']);
  });

  it('reads the letter yo as ye', () => {
    const upperYo = String.fromCharCode(0x401);
    const yo = String.fromCharCode(0x451);
    const ye = String.fromCharCode(0x435);
    expect(normalize(`${upperYo}${yo} X`)).toBe(`${ye}${ye} x`);
  });

  it('leaves one column of the chosen service and only its device type', () => {
    const groups = filterGrid(grid, new Map(), { ...NO_FILTER, service: 'PHONE:battery' });
    expect(groups).toHaveLength(1);
    expect(groups[0].cols).toEqual([1]);
    // The tablet has a service of the same id and name: it is still another service.
    const tablet = filterGrid(grid, new Map(), { ...NO_FILTER, service: 'TABLET:screen' });
    expect(tablet.map((g) => g.group.deviceType)).toEqual(['TABLET']);
  });

  it('keeps models with an empty cell among the shown services, drafts included', () => {
    const empty = { ...NO_FILTER, noPrice: true };
    expect(names(filterGrid(grid, new Map(), empty))).toEqual(['i13', 'ipad']);
    expect(names(filterGrid(grid, new Map(), { ...empty, service: 'TABLET:screen' }))).toEqual(['ipad']);
    const typed = withDraft(new Map(), 'i13', grid.groups[0].models[0].cells[1], '1990');
    expect(names(filterGrid(grid, typed, empty))).toEqual(['ipad']);
  });

  it('keeps the model being typed in even when it stops matching', () => {
    const typed = withDraft(new Map(), 'i13', grid.groups[0].models[0].cells[1], '1990');
    expect(names(filterGrid(grid, typed, { ...NO_FILTER, noPrice: true }, 'i13'))).toEqual(['i13', 'ipad']);
  });

  it('keeps models with unsaved input', () => {
    const typed = withDraft(new Map(), 'i14', grid.groups[0].models[3].cells[0], '6490');
    const changed = { ...NO_FILTER, changed: true };
    expect(names(filterGrid(grid, typed, changed))).toEqual(['i14']);
    expect(names(filterGrid(grid, typed, { ...changed, service: 'PHONE:battery' }))).toEqual([]);
  });

  it('combines the filters and may leave nothing', () => {
    expect(names(filterGrid(grid, new Map(), { ...NO_FILTER, query: '14', noPrice: true }))).toEqual([]);
    expect(names(filterGrid(grid, new Map(), { ...NO_FILTER, query: 'nokia' }))).toEqual([]);
  });

  it('lists the services by device type, in catalog order', () => {
    const choices = serviceChoices(grid);
    expect(choices.map((c) => c.deviceType)).toEqual(['PHONE', 'TABLET']);
    expect(choices[0].options).toEqual([
      { key: 'PHONE:screen', name: 'Screen' },
      { key: 'PHONE:battery', name: 'Battery' },
    ]);
  });
});
