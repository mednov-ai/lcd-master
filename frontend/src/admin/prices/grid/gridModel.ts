import type { components } from '../../../api/schema';
import { BAD_PRICE } from '../tariffs';
import { cellPriceText, parseCellPrice, samePrice } from './cellPrice';

export type BrandPriceGrid = components['schemas']['BrandPriceGrid'];
export type PriceGridGroup = components['schemas']['PriceGridGroup'];
export type GridModel = components['schemas']['GridModel'];
export type GridCell = components['schemas']['GridCell'];
type GridUpdate = components['schemas']['GridUpdate'];

/** What the administrator typed, by cell; a cell that was not touched has no entry. */
export type Drafts = ReadonlyMap<string, string>;

export const cellKey = (modelId: string, serviceId: string) => `${modelId}:${serviceId}`;

export const shownPrice = (cell: GridCell) => cellPriceText(cell.priceRub, cell.fromPrice);

/** The text in the cell: the draft when there is one, the stored price otherwise. */
export function cellText(drafts: Drafts, modelId: string, cell: GridCell): string {
  return drafts.get(cellKey(modelId, cell.serviceId)) ?? shownPrice(cell);
}

export function isChanged(drafts: Drafts, modelId: string, cell: GridCell): boolean {
  const draft = drafts.get(cellKey(modelId, cell.serviceId));
  if (draft === undefined) return false;
  const price = parseCellPrice(draft);
  return price === BAD_PRICE || !samePrice(price, cell.priceRub, cell.fromPrice);
}

export function isBad(drafts: Drafts, modelId: string, cell: GridCell): boolean {
  const draft = drafts.get(cellKey(modelId, cell.serviceId));
  return draft !== undefined && parseCellPrice(draft) === BAD_PRICE;
}

/** Sets the draft of one cell; typing the stored value back removes the draft. */
export function withDraft(drafts: Drafts, modelId: string, cell: GridCell, text: string): Drafts {
  const next = new Map(drafts);
  const key = cellKey(modelId, cell.serviceId);
  const price = parseCellPrice(text);
  const same = price !== BAD_PRICE && samePrice(price, cell.priceRub, cell.fromPrice);
  if (same && text.trim() === shownPrice(cell)) next.delete(key);
  else next.set(key, text);
  return next;
}

interface Place {
  model: GridModel;
  cell: GridCell;
}

function* places(grid: BrandPriceGrid): Generator<Place> {
  for (const group of grid.groups) {
    for (const model of group.models) {
      for (const cell of model.cells) yield { model, cell };
    }
  }
}

export function changedCount(grid: BrandPriceGrid, drafts: Drafts): number {
  let count = 0;
  for (const { model, cell } of places(grid)) if (isChanged(drafts, model.id, cell)) count++;
  return count;
}

/** Changed cells that are not prices: "Save" waits until they are fixed. */
export function badCells(grid: BrandPriceGrid, drafts: Drafts): Place[] {
  const out: Place[] = [];
  for (const place of places(grid)) if (isBad(drafts, place.model.id, place.cell)) out.push(place);
  return out;
}

/**
 * Only the changed cells go to the server, each with the version it was read with:
 * a price changed meanwhile by someone else fails the whole save instead of being overwritten.
 */
export function updateOf(grid: BrandPriceGrid, drafts: Drafts): GridUpdate {
  const cells = [];
  for (const { model, cell } of places(grid)) {
    if (!isChanged(drafts, model.id, cell)) continue;
    const price = parseCellPrice(drafts.get(cellKey(model.id, cell.serviceId)) ?? '');
    const read = price === BAD_PRICE ? null : price;
    cells.push({
      modelId: model.id,
      serviceId: cell.serviceId,
      priceRub: read?.rub ?? null,
      fromPrice: read?.from ?? false,
      version: cell.version ?? null,
    });
  }
  return { cells };
}

/**
 * After "Refresh": drafts that still differ from the new prices stay, drafts the new data already
 * holds disappear. The administrator's input is never thrown away silently.
 */
export function keepDrafts(grid: BrandPriceGrid, drafts: Drafts): Drafts {
  const next = new Map<string, string>();
  for (const { model, cell } of places(grid)) {
    const key = cellKey(model.id, cell.serviceId);
    const draft = drafts.get(key);
    if (draft !== undefined && isChanged(drafts, model.id, cell)) next.set(key, draft);
  }
  return next;
}
