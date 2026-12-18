import type { MessageKey } from '../../i18n';
import type { Role } from '../auth/auth';
import type { IconName } from './BarIcon';

export interface BarItem {
  /** Address under /admin, with its query for "My orders". */
  to: string;
  label: MessageKey;
  icon: IconName;
  /** The big round button in the middle. */
  center?: boolean;
  /** Shows the number of new requests waiting for an answer. */
  waiting?: boolean;
}

const SELLERS: Role[] = ['ADMIN', 'SELLER'];

function any(roles: Role[], wanted: Role[]): boolean {
  return wanted.some((role) => roles.includes(role));
}

/** Items of the bottom bar: the centre is "Accept" for whoever takes devices in, "My orders" for a master. */
export function barItems(roles: Role[]): BarItem[] {
  const seller = any(roles, SELLERS);
  const items: BarItem[] = [{ to: '', label: 'admin.menu.orders', icon: 'orders' }];
  if (seller) items.push({ to: 'requests', label: 'admin.menu.requests', icon: 'requests', waiting: true });
  if (seller) items.push({ to: 'orders/new', label: 'admin.menu.newOrder', icon: 'accept', center: true });
  else items.push({ to: '?mine=1', label: 'admin.menu.myOrders', icon: 'mine', center: true });
  items.push({ to: 'prices', label: 'admin.menu.prices', icon: 'prices' });
  items.push({ to: 'more', label: 'admin.menu.more', icon: 'more' });
  return items;
}

/** Whether the item is the page now open: the orders list and "My orders" share a path and differ by the query. */
export function isCurrent(item: BarItem, path: string, search: string): boolean {
  const mine = new URLSearchParams(search).get('mine') === '1';
  if (item.to === '?mine=1') return path === '' && mine;
  if (item.to === '') return (path === '' && !mine) || (path.startsWith('orders/') && path !== 'orders/new');
  if (item.to === 'requests') return path.startsWith('requests');
  return path === item.to || path.startsWith(item.to + '/');
}
