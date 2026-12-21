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

/** Services with a price shown at once; the rest wait under "All repairs" (specs/price-finder). */
export const VISIBLE_ROWS = 6;

export interface Rows {
  /** The first services with a price, in the order of services. */
  shown: PublicPrice[];
  /** The other services and every "price on request" one, in the order of services. */
  more: PublicPrice[];
}

/** Splits the prices of a model into the rows on view and the ones under "All repairs: N more". */
export function splitRows(services: PublicPrice[]): Rows {
  const shown: PublicPrice[] = [];
  const more: PublicPrice[] = [];
  for (const service of services) {
    if (service.priceRub != null && shown.length < VISIBLE_ROWS) shown.push(service);
    else more.push(service);
  }
  return { shown, more };
}

/** A ticked service under "All repairs" opens the list, so a ticked service is always on view. */
export function pickedInMore(rows: Rows, picked: string[]): boolean {
  return rows.more.some((s) => picked.includes(s.serviceId));
}

export interface Symptom {
  serviceId: string;
  text: string;
}

/** "What happened?" buttons: the symptoms the admin set on the services of this model, in their order. */
export function symptomsOf(services: PublicPrice[]): Symptom[] {
  const out: Symptom[] = [];
  for (const service of services) {
    const text = service.symptom?.trim();
    if (text) out.push({ serviceId: service.serviceId, text });
  }
  return out;
}

/** Group of a service among the services of the model; a blank group is no group. */
function groupOf(services: PublicPrice[], serviceId: string): string | undefined {
  const group = services.find((s) => s.serviceId === serviceId)?.choiceGroup?.trim();
  return group ? group : undefined;
}

/**
 * Ticks or unticks a service. Services of one "one of" group exclude each other (specs/price-finder):
 * ticking one unticks the others of its group, so the total never adds two repairs of which one is needed.
 */
export function tick(ids: string[], serviceId: string, services: PublicPrice[]): string[] {
  if (ids.includes(serviceId)) return ids.filter((id) => id !== serviceId);
  const group = groupOf(services, serviceId);
  const kept = group ? ids.filter((id) => groupOf(services, id) !== group) : ids;
  return [...kept, serviceId];
}

/**
 * Names of the services the visitor chooses one of: every "one of" group that has a ticked service and more
 * than one service of this model. Each group is a list of names in the order of services.
 */
export function oneOfGroups(services: PublicPrice[], picked: string[]): string[][] {
  const out: string[][] = [];
  const seen: string[] = [];
  for (const service of services) {
    const group = groupOf(services, service.serviceId);
    if (!group || seen.includes(group)) continue;
    seen.push(group);
    const members = services.filter((s) => groupOf(services, s.serviceId) === group);
    if (members.length > 1 && members.some((s) => picked.includes(s.serviceId))) {
      out.push(members.map((s) => s.name));
    }
  }
  return out;
}
