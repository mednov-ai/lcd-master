import type { components } from '../api/schema';

export type ModelPrices = components['schemas']['ModelPricesView'];
export type PublicPrice = components['schemas']['PublicPrice'];

/** The total is "from" when some picked service with a price is "from". */
export function pickedFrom(services: PublicPrice[], picked: string[]): boolean {
  return services.some((s) => picked.includes(s.serviceId) && s.priceRub != null && s.fromPrice);
}

/** Sum of the picked services that have a price; "price on request" does not count. */
export function pickedTotal(services: PublicPrice[], picked: string[]): number {
  let total = 0;
  for (const service of services) {
    if (picked.includes(service.serviceId) && service.priceRub != null) total += service.priceRub;
  }
  return total;
}
