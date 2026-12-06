import type { components } from '../api/schema';

export type ModelPrices = components['schemas']['ModelPricesView'];
export type PublicPrice = components['schemas']['PublicPrice'];

/** Sum of the picked services that have a price; "price on request" does not count. */
export function pickedTotal(services: PublicPrice[], picked: string[]): number {
  let total = 0;
  for (const service of services) {
    if (picked.includes(service.serviceId) && service.priceRub != null) total += service.priceRub;
  }
  return total;
}

/** Demo mark for the model: the whole model or at least one of its prices is a demo. */
export function hasDemo(prices: ModelPrices): boolean {
  return prices.demo || prices.services.some((s) => s.demo);
}
