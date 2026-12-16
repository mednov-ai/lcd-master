import type { OrderRow, OrderStatus } from './model';
import { STATUSES } from './model';

/** One quick filter at a time: all orders, mine (a master's), without a master, or overdue. */
export type Quick = 'all' | 'mine' | 'free' | 'overdue';
export const QUICKS: Quick[] = ['all', 'mine', 'free', 'overdue'];

/** Filters live in the address, so "Back" from an order returns to the same list. */
export interface Filters {
  status?: OrderStatus;
  quick: Quick;
  pointId?: string;
  q?: string;
  page: number;
}

function quickOf(params: URLSearchParams): Quick {
  if (params.get('mine') === '1') return 'mine';
  if (params.get('free') === '1') return 'free';
  if (params.get('overdue') === '1') return 'overdue';
  return 'all';
}

export function readFilters(params: URLSearchParams): Filters {
  return {
    status: (params.get('status') as OrderStatus | null) ?? undefined,
    quick: quickOf(params),
    pointId: params.get('point') ?? undefined,
    q: params.get('q') ?? undefined,
    page: Number(params.get('page') ?? 0),
  };
}

export function writeFilters(filters: Filters): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.status) out.status = filters.status;
  if (filters.quick !== 'all') out[filters.quick] = '1';
  if (filters.pointId) out.point = filters.pointId;
  if (filters.q) out.q = filters.q;
  if (filters.page > 0) out.page = String(filters.page);
  return out;
}

export interface Group {
  status: OrderStatus;
  rows: OrderRow[];
  /** All orders in this status with the same search and point, not only this page. */
  count: number;
}

/** Orders of the page by status in the order of the work; a status shows when it has orders anywhere. */
export function groupByStatus(rows: OrderRow[], counts: Partial<Record<OrderStatus, number>>): Group[] {
  const groups: Group[] = [];
  for (const status of STATUSES) {
    const inGroup = rows.filter((row) => row.status === status);
    const count = Math.max(counts[status] ?? 0, inGroup.length);
    if (count > 0) groups.push({ status, rows: inGroup, count });
  }
  return groups;
}

const FOLDED_KEY = 'lcd.admin.orderGroups';

/** Folded groups are kept on this device; only status names, no personal data. */
export function readFolded(): OrderStatus[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((each): each is OrderStatus => STATUSES.includes(each as OrderStatus));
  } catch {
    return [];
  }
}

export function saveFolded(folded: OrderStatus[]): void {
  try {
    localStorage.setItem(FOLDED_KEY, JSON.stringify(folded));
  } catch {
    // Private mode without storage: groups simply open again next time.
  }
}
