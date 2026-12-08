import { describe, expect, it } from 'vitest';
import { BAD_PRICE } from '../tariffs';
import { cellPriceText, parseCellPrice, samePrice } from './cellPrice';

/** "ot": the word of the "from" mark as ru.json has it. */
const FROM = '\u043e\u0442';

describe('grid cell price', () => {
  it('reads a plain price, a "from" price in any case and spacing, and refuses the rest', () => {
    expect(parseCellPrice('4 500')).toEqual({ rub: 4500, from: false });
    expect(parseCellPrice(`${FROM} 4500`)).toEqual({ rub: 4500, from: true });
    expect(parseCellPrice(`${FROM.toUpperCase()}4500`)).toEqual({ rub: 4500, from: true });
    expect(parseCellPrice(`${FROM} 4 500 ₽`)).toEqual({ rub: 4500, from: true });
    expect(parseCellPrice('')).toBeNull();
    expect(parseCellPrice(FROM)).toBe(BAD_PRICE);
    expect(parseCellPrice('abc')).toBe(BAD_PRICE);
  });

  it('shows the stored price and compares the mark too', () => {
    expect(cellPriceText(2500, true)).toBe(`${FROM} 2500`);
    expect(cellPriceText(2500, false)).toBe('2500');
    expect(cellPriceText(null, true)).toBe('');
    expect(samePrice({ rub: 2500, from: true }, 2500, true)).toBe(true);
    expect(samePrice({ rub: 2500, from: false }, 2500, true)).toBe(false);
    expect(samePrice(null, null, false)).toBe(true);
  });
});
