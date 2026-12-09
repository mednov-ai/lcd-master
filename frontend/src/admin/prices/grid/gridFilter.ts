import {
  cellText,
  isChanged,
  type BrandPriceGrid,
  type Drafts,
  type GridModel,
  type PriceGridGroup,
} from './gridModel';

/** What the administrator narrowed the grid to (specs/catalog-admin, "Price grid filters"). */
export interface GridFilter {
  /** Part of the model name; every word has to be found. */
  query: string;
  /** The one service to show as serviceKey(deviceType, serviceId), or empty for all services. */
  service: string;
  /** Only models with an empty cell among the shown services. */
  noPrice: boolean;
  /** Only models with unsaved input among the shown services. */
  changed: boolean;
}

export const NO_FILTER: GridFilter = { query: '', service: '', noPrice: false, changed: false };

/** One device type after the filter: the models left and the indexes of the services left. */
export interface VisibleGroup {
  group: PriceGridGroup;
  models: GridModel[];
  cols: number[];
}

/** Cyrillic yo and ye by code: no Russian letters in code (AGENTS.md). */
const YO = String.fromCharCode(0x451);
const YE = String.fromCharCode(0x435);

/** Lower case, "yo" read as "ye", runs of spaces as one: what the search compares. */
export function normalize(text: string): string {
  return text.toLowerCase().replaceAll(YO, YE).replace(/\s+/g, ' ').trim();
}

export function isFiltered(filter: GridFilter): boolean {
  return filter.query.trim() !== '' || filter.service !== '' || filter.noPrice || filter.changed;
}

export const serviceKey = (deviceType: string, serviceId: string) => `${deviceType}:${serviceId}`;

/** Services of one device type for the service list: [key] is what the filter keeps. */
export interface ServiceChoice {
  deviceType: PriceGridGroup['deviceType'];
  options: { key: string; name: string }[];
}

/** The service list, grouped by device type, in catalog order. */
export function serviceChoices(grid: BrandPriceGrid): ServiceChoice[] {
  return grid.groups.map((group) => ({
    deviceType: group.deviceType,
    options: group.services.map((service) => ({
      key: serviceKey(group.deviceType, service.id),
      name: service.name,
    })),
  }));
}

export function modelCount(groups: { models: GridModel[] }[]): number {
  let count = 0;
  for (const group of groups) count += group.models.length;
  return count;
}

function visibleCols(group: PriceGridGroup, service: string): number[] {
  const cols: number[] = [];
  group.services.forEach((item, index) => {
    if (service === '' || serviceKey(group.deviceType, item.id) === service) cols.push(index);
  });
  return cols;
}

function nameMatches(model: GridModel, words: string[]): boolean {
  const name = normalize(model.name);
  for (const word of words) {
    if (!name.includes(word)) return false;
  }
  return true;
}

function hasEmptyCell(model: GridModel, cols: number[], drafts: Drafts): boolean {
  for (const col of cols) {
    if (cellText(drafts, model.id, model.cells[col]).trim() === '') return true;
  }
  return false;
}

function hasChange(model: GridModel, cols: number[], drafts: Drafts): boolean {
  for (const col of cols) {
    if (isChanged(drafts, model.id, model.cells[col])) return true;
  }
  return false;
}

function modelMatches(model: GridModel, cols: number[], drafts: Drafts, filter: GridFilter, words: string[]) {
  if (!nameMatches(model, words)) return false;
  if (filter.noPrice && !hasEmptyCell(model, cols, drafts)) return false;
  if (filter.changed && !hasChange(model, cols, drafts)) return false;
  return true;
}

/**
 * The part of the grid the filter leaves. [keep] is the model whose cell has the focus: it stays
 * on screen even when the input in it stops matching, so the row never vanishes under the caret.
 * Device types with no model left, or other than the type of the chosen service, are left out.
 */
export function filterGrid(
  grid: BrandPriceGrid,
  drafts: Drafts,
  filter: GridFilter,
  keep: string | null = null,
): VisibleGroup[] {
  const words = normalize(filter.query).split(' ').filter(Boolean);
  const out: VisibleGroup[] = [];
  for (const group of grid.groups) {
    const cols = visibleCols(group, filter.service);
    if (cols.length === 0) continue;
    const models: GridModel[] = [];
    for (const model of group.models) {
      if (model.id === keep || modelMatches(model, cols, drafts, filter, words)) models.push(model);
    }
    if (models.length > 0) out.push({ group, models, cols });
  }
  return out;
}
