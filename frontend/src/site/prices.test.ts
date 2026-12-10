import { describe, expect, it } from 'vitest';
import { formatPrice } from '../track/format';
import { pickedFrom, pickedInMore, pickedTotal, splitRows, symptomsOf, type PublicPrice } from './prices';

const service = (
  serviceId: string,
  priceRub: number | null,
  fromPrice = false,
  symptom: string | null = null,
): PublicPrice => ({
  serviceId,
  name: serviceId,
  priceRub,
  fromPrice,
  durationMinutes: null,
  symptom,
});

/** 12 services with a price and 8 "on request", mixed as in the old site price list. */
function iphone11(): PublicPrice[] {
  const out: PublicPrice[] = [];
  for (let i = 1; i <= 20; i++) out.push(service(`s${i}`, i % 5 === 0 || i > 16 ? null : 1000 * i));
  return out;
}

describe('prices', () => {
  const services = [service('screen', 3000), service('battery', 1500), service('glass', null)];

  it('adds up the picked services with a price', () => {
    expect(pickedTotal(services, ['screen', 'battery'])).toBe(4500);
    expect(pickedTotal(services, ['screen', 'glass'])).toBe(3000);
    expect(pickedTotal(services, [])).toBe(0);
  });

  it('marks a price and the total "from" when a picked price is "from"', () => {
    const list = [service('port', 2500, true), service('battery', 1500), service('glass', null, true)];
    // NBSP between digit groups and before the ruble sign, as Intl and ru.json write them.
    expect(formatPrice(4500, false)).toBe('4\u00a0500 \u20bd');
    expect(formatPrice(2500, true)).toBe('\u043e\u0442 2\u00a0500 \u20bd');
    expect(pickedTotal(list, ['port', 'battery'])).toBe(4000);
    expect(pickedFrom(list, ['port', 'battery'])).toBe(true);
    expect(pickedFrom(list, ['battery', 'glass'])).toBe(false);
  });

  it('shows the first six services with a price, the rest and "on request" are under "All repairs"', () => {
    const rows = splitRows(iphone11());
    expect(rows.shown.map((s) => s.serviceId)).toEqual(['s1', 's2', 's3', 's4', 's6', 's7']);
    expect(rows.more).toHaveLength(14);
    expect(rows.more[0].serviceId).toBe('s5');
  });

  it('has no "All repairs" when every service with a price fits and none is on request', () => {
    const rows = splitRows([service('a', 1), service('b', 2), service('c', 3), service('d', 4)]);
    expect(rows.shown).toHaveLength(4);
    expect(rows.more).toHaveLength(0);
  });

  it('opens "All repairs" when a service under it is ticked', () => {
    const rows = splitRows(iphone11());
    expect(pickedInMore(rows, ['s1'])).toBe(false);
    expect(pickedInMore(rows, ['s8'])).toBe(true);
  });

  it('takes symptoms in the order of services and skips services without one', () => {
    const list = [
      service('water', null, false, 'W'),
      service('screen', 3000, true, 'S'),
      service('glass', 900),
    ];
    expect(symptomsOf(list)).toEqual([
      { serviceId: 'water', text: 'W' },
      { serviceId: 'screen', text: 'S' },
    ]);
    expect(symptomsOf([service('glass', 900), service('blank', 900, false, '  ')])).toEqual([]);
  });
});
