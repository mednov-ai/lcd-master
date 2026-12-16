import { useCallback } from 'react';
import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { useQuery } from '../../api/hooks';
import { t, type MessageKey } from '../../i18n';
import { hasRole, useStaff } from '../auth/auth';
import { Pills, type Pill } from '../shell/Pills';
import { QUICKS, type Filters, type Quick } from './orderFilters';

export type OrderCounts = components['schemas']['OrderCounts'];

const LABELS: Record<Quick, MessageKey> = {
  all: 'admin.orders.all',
  mine: 'admin.orders.mine',
  free: 'admin.orders.free',
  overdue: 'admin.orders.overdue',
};

/** Numbers of the pills and status groups, for the same search and point as the list. */
export function useOrderCounts(pointId?: string, q?: string): OrderCounts | undefined {
  const load = useCallback(
    (signal: AbortSignal) =>
      unwrap(api.GET('/api/v1/admin/orders/counts', { params: { query: { pointId, q } }, signal })),
    [pointId, q],
  );
  return useQuery(load).data;
}

interface Props {
  filters: Filters;
  counts?: OrderCounts;
  apply: (next: Partial<Filters>) => void;
}

/** "All / Mine / Without a master / Overdue" with numbers; "Mine" only for a master (specs/repair-orders). */
export function QuickPills({ filters, counts, apply }: Props) {
  const staff = useStaff();
  const master = hasRole(staff, 'MASTER');
  const pills: Pill<Quick>[] = [];
  for (const quick of QUICKS) {
    if (quick === 'mine' && !master) continue;
    pills.push({ value: quick, label: t(LABELS[quick]), count: counts?.[quick] });
  }
  return (
    <Pills
      label="admin.orders.quick"
      pills={pills}
      value={filters.quick}
      onChange={(quick) => apply({ quick })}
    />
  );
}
