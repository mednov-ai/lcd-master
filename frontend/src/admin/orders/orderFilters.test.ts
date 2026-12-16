import { afterEach, describe, expect, it } from 'vitest';
import type { OrderRow } from './model';
import { groupByStatus, readFilters, readFolded, saveFolded, writeFilters } from './orderFilters';

const row = (id: string, status: OrderRow['status']) => ({ id, status }) as OrderRow;

describe('order list filters', () => {
  afterEach(() => localStorage.clear());

  it('keeps one quick filter in the address', () => {
    const filters = readFilters(new URLSearchParams('overdue=1&q=pixel'));
    expect(filters.quick).toBe('overdue');
    expect(writeFilters({ ...filters, quick: 'free' })).toEqual({ free: '1', q: 'pixel' });
    expect(writeFilters({ ...filters, quick: 'all' })).toEqual({ q: 'pixel' });
  });

  it('groups the page by status in the order of the work, with counts of all orders', () => {
    const groups = groupByStatus([row('a', 'READY'), row('b', 'ACCEPTED'), row('c', 'READY')], {
      ACCEPTED: 5,
      READY: 2,
      ISSUED: 0,
      IN_REPAIR: 1,
    });
    expect(groups.map((g) => [g.status, g.rows.length, g.count])).toEqual([
      ['ACCEPTED', 1, 5],
      ['IN_REPAIR', 0, 1],
      ['READY', 2, 2],
    ]);
  });

  it('remembers folded groups and ignores what it does not know', () => {
    saveFolded(['READY']);
    expect(readFolded()).toEqual(['READY']);
    localStorage.setItem('lcd.admin.orderGroups', '["READY","NOPE"]');
    expect(readFolded()).toEqual(['READY']);
    localStorage.setItem('lcd.admin.orderGroups', 'broken');
    expect(readFolded()).toEqual([]);
  });
});
