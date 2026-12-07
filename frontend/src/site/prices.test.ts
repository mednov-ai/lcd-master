import { describe, expect, it } from 'vitest';
import { pickedTotal, type PublicPrice } from './prices';

const service = (serviceId: string, priceRub: number | null): PublicPrice => ({
  serviceId,
  name: serviceId,
  priceRub,
  durationMinutes: null,
});

describe('prices', () => {
  const services = [service('screen', 3000), service('battery', 1500), service('glass', null)];

  it('adds up the picked services with a price', () => {
    expect(pickedTotal(services, ['screen', 'battery'])).toBe(4500);
    expect(pickedTotal(services, ['screen', 'glass'])).toBe(3000);
    expect(pickedTotal(services, [])).toBe(0);
  });
});
