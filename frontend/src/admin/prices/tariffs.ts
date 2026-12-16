import type { components } from '../../api/schema';
import { BAD_DURATION, hoursText, parseHours } from '../../site/duration';
import { LIMITS, type TariffRow, type TariffSheet } from './catalogApi';

type TariffUpdate = components['schemas']['TariffUpdate'];

/** What the administrator typed in one row of the prices table. */
export interface Draft {
  price: string;
  /** "From": the least price, exact after diagnostics. */
  from: boolean;
  /** Repair time in hours, as typed: "0,5". */
  duration: string;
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
    from: row.fromPrice,
    duration: hoursText(row.durationMinutes),
  }));
}

export function rowChanged(row: TariffRow, draft: Draft): boolean {
  if (parsePrice(draft.price) !== (row.priceRub ?? null)) return true;
  if (draft.from !== row.fromPrice) return true;
  // Minutes are compared, so "0,33" read back for 20 minutes is no change.
  return parseHours(draft.duration) !== (row.durationMinutes ?? null);
}

export function hasChanges(sheet: TariffSheet, drafts: Draft[]): boolean {
  return sheet.rows.some((row, i) => rowChanged(row, drafts[i]));
}

/** Rows that differ from the server: the number on "Save · N". */
export function changedCount(sheet: TariffSheet, drafts: Draft[]): number {
  return sheet.rows.filter((row, i) => rowChanged(row, drafts[i])).length;
}

/** "From" with no price: the mark means nothing alone. */
export function fromWithoutPrice(draft: Draft): boolean {
  return draft.from && parsePrice(draft.price) === null;
}

/** A price or a repair time the server would refuse: the form is not sent. */
export function hasBadInput(drafts: Draft[]): boolean {
  return drafts.some(
    (draft) =>
      parsePrice(draft.price) === BAD_PRICE ||
      fromWithoutPrice(draft) ||
      parseHours(draft.duration) === BAD_DURATION,
  );
}

/**
 * One save for the whole table. Every row carries the version it was read with,
 * so a change made meanwhile in another tab is refused instead of overwritten.
 */
export function updateOf(sheet: TariffSheet, drafts: Draft[]): TariffUpdate {
  const rows = sheet.rows.map((row, i) => {
    const draft = drafts[i];
    const price = parsePrice(draft.price);
    const minutes = parseHours(draft.duration);
    return {
      serviceId: row.serviceId,
      priceRub: price === BAD_PRICE ? null : price,
      fromPrice: draft.from,
      durationMinutes: minutes === BAD_DURATION ? null : minutes,
      version: row.version ?? null,
    };
  });
  return { rows };
}
