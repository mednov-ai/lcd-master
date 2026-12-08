import { t } from '../../../i18n';
import { BAD_PRICE, parsePrice } from '../tariffs';

/** A price typed in a grid cell: rubles and the "from" mark. */
export interface CellPrice {
  rub: number;
  from: boolean;
}

/**
 * "4500" -> 4500; "from 4500", "FROM4500", "from 4 500" -> 4500 with the mark (the word comes from ru.json);
 * empty -> null ("price on request"); anything else, "from" alone included -> BAD_PRICE.
 */
export function parseCellPrice(text: string): CellPrice | null | typeof BAD_PRICE {
  const trimmed = text.trim();
  const word = t('common.price.fromWord');
  const from = trimmed.toLowerCase().startsWith(word.toLowerCase());
  const rest = from ? trimmed.slice(word.length) : trimmed;
  const price = parsePrice(rest.replace(/₽/g, ''));
  if (price === BAD_PRICE) return BAD_PRICE;
  if (price === null) return from ? BAD_PRICE : null;
  return { rub: price, from };
}

/** The stored price as the cell shows it: "4500" or "from 4500". */
export function cellPriceText(rub: number | null | undefined, from: boolean): string {
  if (rub == null) return '';
  if (!from) return String(rub);
  return `${t('common.price.fromWord')} ${rub}`;
}

/** Same price and mark: typing the stored value back is no change. */
export function samePrice(a: CellPrice | null, rub: number | null | undefined, from: boolean): boolean {
  if (a === null) return rub == null;
  return a.rub === rub && a.from === (from && rub != null);
}
