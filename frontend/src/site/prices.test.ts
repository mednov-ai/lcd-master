import { describe, expect, it } from 'vitest';
import { hasDemo, pickedTotal, type PublicPrice } from './prices';

const service = (serviceId: string, priceRub: number | null, demo = false): PublicPrice => ({
  serviceId,
  name: serviceId,
  priceRub,
  duration: null,
  demo,
});

describe('prices', () => {
  const services = [service('screen', 3000), service('battery', 1500), service('glass', null)];

  it('adds up the picked services with a price', () => {
    expect(pickedTotal(services, ['screen', 'battery'])).toBe(4500);
    expect(pickedTotal(services, ['screen', 'glass'])).toBe(3000);
    expect(pickedTotal(services, [])).toBe(0);
  });

  it('marks the model as demo when any price is a demo', () => {
    const model = { slug: 'm', name: 'M', brand: 'B', demo: false, services };
    expect(hasDemo(model)).toBe(false);
    expect(hasDemo({ ...model, services: [...services, service('x', 1, true)] })).toBe(true);
    expect(hasDemo({ ...model, demo: true })).toBe(true);
  });
});
