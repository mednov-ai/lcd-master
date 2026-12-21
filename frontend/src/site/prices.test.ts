import { describe, expect, it } from 'vitest';
import { formatPrice } from '../track/format';
import {
  oneOfGroups,
  pickedFrom,
  pickedInMore,
  pickedTotal,
  splitRows,
  symptomsOf,
  tick,
  type PublicPrice,
} from './prices';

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
  choiceGroup: null,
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

describe('"one of" groups', () => {
  const inGroup = (serviceId: string, choiceGroup: string | null): PublicPrice => ({
    ...service(serviceId, 1000),
    choiceGroup,
  });
  const services = [
    inGroup('display', 'Screen'),
    inGroup('glass', 'Screen'),
    inGroup('battery', null),
    inGroup('back', 'Back'),
  ];

  it('the second service of a group unticks the first', () => {
    expect(tick(['display'], 'glass', services)).toEqual(['glass']);
    expect(tick(['battery', 'display'], 'glass', services)).toEqual(['battery', 'glass']);
  });

  it('services without a group and of other groups stay ticked', () => {
    expect(tick(['display'], 'battery', services)).toEqual(['display', 'battery']);
    expect(tick(['display', 'battery'], 'back', services)).toEqual(['display', 'battery', 'back']);
  });

  it('a second press unticks the service and nothing else', () => {
    expect(tick(['glass', 'battery'], 'glass', services)).toEqual(['battery']);
  });

  it('a service the model does not have is ticked as one without a group', () => {
    expect(tick(['display'], 'unknown', services)).toEqual(['display', 'unknown']);
  });

  it('names the services of a group while one of them is ticked', () => {
    expect(oneOfGroups(services, ['glass', 'battery'])).toEqual([['display', 'glass']]);
    expect(oneOfGroups(services, ['battery'])).toEqual([]);
    // A group of one service of this model excludes nothing: no note.
    expect(oneOfGroups(services, ['back'])).toEqual([]);
  });
});
