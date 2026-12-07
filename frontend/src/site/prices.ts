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
