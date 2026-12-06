import type { components } from '../../api/schema';
import { LIMITS, type TariffRow, type TariffSheet } from './catalogApi';

type TariffUpdate = components['schemas']['TariffUpdate'];

/** What the administrator typed in one row of the prices table. */
export interface Draft {
  price: string;
  duration: string;
  demo: boolean;
  /** The demo box was clicked: its value is sent as is; otherwise the server decides. */
  demoTouched: boolean;
}

export const BAD_PRICE = 'bad';

/** "4 990" -> 4990, empty -> null ("price on request"), anything else -> BAD_PRICE. */
export function parsePrice(text: string): number | null | typeof BAD_PRICE {
  const digits = text.replace(/\s/g, '');
  if (digits === '') return null;
  if (!/^\d+$/.test(digits)) return BAD_PRICE;
  const value = Number(digits);
  return value <= LIMITS.priceMax ? value : BAD_PRICE;
}

export function draftsOf(sheet: TariffSheet): Draft[] {
  return sheet.rows.map((row) => ({
    price: row.priceRub == null ? '' : String(row.priceRub),
    duration: row.durationText ?? '',
    demo: row.demo,
    demoTouched: false,
  }));
}

/**
 * Demo mark the row will have after saving: a new price clears it (specs/catalog-admin),
 * unless the administrator ticked it again.
 */
export function shownDemo(row: TariffRow, draft: Draft): boolean {
  if (draft.demoTouched) return draft.demo;
  return row.demo && parsePrice(draft.price) === (row.priceRub ?? null);
}

function rowChanged(row: TariffRow, draft: Draft): boolean {
  if (parsePrice(draft.price) !== (row.priceRub ?? null)) return true;
  if (draft.duration.trim() !== (row.durationText ?? '')) return true;
  return shownDemo(row, draft) !== row.demo;
}

export function hasChanges(sheet: TariffSheet, drafts: Draft[]): boolean {
  return sheet.rows.some((row, i) => rowChanged(row, drafts[i]));
}

export function hasBadPrice(drafts: Draft[]): boolean {
  return drafts.some((draft) => parsePrice(draft.price) === BAD_PRICE);
}

/**
 * One save for the whole table. Every row carries the version it was read with,
 * so a change made meanwhile in another tab is refused instead of overwritten.
 */
export function updateOf(sheet: TariffSheet, drafts: Draft[]): TariffUpdate {
  const rows = sheet.rows.map((row, i) => {
    const draft = drafts[i];
    const price = parsePrice(draft.price);
    return {
      serviceId: row.serviceId,
      priceRub: price === BAD_PRICE ? null : price,
      durationText: draft.duration.trim() || null,
      demo: draft.demoTouched ? draft.demo : null,
      version: row.version ?? null,
    };
  });
  return { rows };
}
