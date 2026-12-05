import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import type { MessageKey } from '../../i18n';
import type { Role } from '../auth/auth';

export type OrderView = components['schemas']['OrderView'];
export type OrderRow = components['schemas']['OrderRow'];
export type OrderStatus = OrderView['status'];
export type PointView = components['schemas']['PointView'];
export type CatalogView = components['schemas']['CatalogView'];
export type RequestView = components['schemas']['RequestView'];

export const STATUSES: OrderStatus[] = [
  'ACCEPTED',
  'DIAGNOSTICS',
  'AWAITING_APPROVAL',
  'AWAITING_PART',
  'IN_REPAIR',
  'READY',
  'REFUSED',
  'ISSUED',
  'ISSUED_UNREPAIRED',
];

/** Statuses of the repair itself: any may follow any other (the same table as OrderStatus.kt). */
const WORK: OrderStatus[] = ['ACCEPTED', 'DIAGNOSTICS', 'AWAITING_APPROVAL', 'AWAITING_PART', 'IN_REPAIR'];

/** Statuses a master may set; the rest are the seller's (specs/staff-roles). */
const MASTER_TARGETS: OrderStatus[] = [
  'DIAGNOSTICS',
  'AWAITING_APPROVAL',
  'AWAITING_PART',
  'IN_REPAIR',
  'READY',
];

export function isClosed(status: OrderStatus): boolean {
  return status === 'ISSUED' || status === 'ISSUED_UNREPAIRED';
}

/** Statuses offered as buttons; issuing goes through its own form, so ISSUED* are not here. */
export function nextStatuses(status: OrderStatus, roles: Role[]): OrderStatus[] {
  let next: OrderStatus[] = [];
  if (WORK.includes(status)) next = [...WORK.filter((s) => s !== status), 'READY', 'REFUSED'];
  if (status === 'READY') next = ['IN_REPAIR'];
  const onlyMaster = roles.includes('MASTER') && !roles.includes('ADMIN') && !roles.includes('SELLER');
  if (onlyMaster) next = next.filter((s) => MASTER_TARGETS.includes(s));
  return next;
}

/** READY and REFUSED end with handing the device back. */
export function canIssue(status: OrderStatus): boolean {
  return status === 'READY' || status === 'REFUSED';
}

export function statusKey(status: OrderStatus): MessageKey {
  return `admin.status.${status}`;
}

/** Price the customer has agreed to; above it the order waits for a new agreement. */
export function baseline(order: OrderView): number {
  return order.agreedRub ?? order.preliminaryRub ?? 0;
}

export const loadPoints = (signal: AbortSignal) => unwrap(api.GET('/api/v1/admin/points', { signal }));

export const loadCatalog = (signal: AbortSignal) => unwrap(api.GET('/api/v1/catalog', { signal }));

export const ORDERS_PATH = '/admin';

export function orderPath(id: string): string {
  return `${ORDERS_PATH}/orders/${id}`;
}
