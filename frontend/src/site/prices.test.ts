import { describe, expect, it } from 'vitest';
import { formatPrice } from '../track/format';
import { pickedFrom, pickedTotal, type PublicPrice } from './prices';

const service = (serviceId: string, priceRub: number | null, fromPrice = false): PublicPrice => ({
  serviceId,
  name: serviceId,
  priceRub,
  fromPrice,
  durationMinutes: null,
});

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
});
