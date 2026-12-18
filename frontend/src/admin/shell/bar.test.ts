import { describe, expect, it } from 'vitest';
import { barItems, isCurrent } from './bar';

const labels = (roles: Parameters<typeof barItems>[0]) => barItems(roles).map((item) => item.label);

describe('bottom bar', () => {
  it('gives a seller requests and Accept in the centre', () => {
    expect(labels(['SELLER'])).toEqual([
      'admin.menu.orders',
      'admin.menu.requests',
      'admin.menu.newOrder',
      'admin.menu.prices',
      'admin.menu.more',
    ]);
    expect(barItems(['SELLER']).find((item) => item.center)?.to).toBe('orders/new');
  });

  it('gives a master My orders in the centre and no requests', () => {
    expect(labels(['MASTER'])).toEqual([
      'admin.menu.orders',
      'admin.menu.myOrders',
      'admin.menu.prices',
      'admin.menu.more',
    ]);
  });

  it('gives every item an icon of its own', () => {
    const icons = barItems(['SELLER']).map((item) => item.icon);
    expect(icons).toEqual(['orders', 'requests', 'accept', 'prices', 'more']);
    expect(barItems(['MASTER']).find((item) => item.center)?.icon).toBe('mine');
  });

  it('gives a master who is also a seller Accept', () => {
    expect(barItems(['MASTER', 'SELLER']).find((item) => item.center)?.label).toBe('admin.menu.newOrder');
  });

  it('marks the open page, telling the order list from My orders', () => {
    const [orders, , prices] = barItems(['MASTER']);
    const mine = barItems(['MASTER'])[1];
    expect(isCurrent(orders, '', '')).toBe(true);
    expect(isCurrent(mine, '', '?mine=1')).toBe(true);
    expect(isCurrent(orders, '', '?mine=1')).toBe(false);
    expect(isCurrent(orders, 'orders/42', '')).toBe(true);
    expect(isCurrent(prices, 'prices/models/7', '')).toBe(true);
    expect(isCurrent(barItems(['SELLER'])[1], 'requests/reminders', '')).toBe(true);
  });
});
