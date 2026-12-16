import { useCallback } from 'react';
import { api, unwrap } from '../../api/client';
import { useQuery } from '../../api/hooks';
import type { components } from '../../api/schema';

export type RequestReminderGroup = components['schemas']['RequestReminderGroup'];
export type OrderReminderGroup = components['schemas']['OrderReminderGroup'];

export interface Reminders {
  requests: RequestReminderGroup[];
  orders: OrderReminderGroup[];
}

async function loadReminders(signal: AbortSignal): Promise<Reminders> {
  const requests = unwrap(api.GET('/api/v1/admin/requests/reminders', { signal }));
  const orders = unwrap(api.GET('/api/v1/admin/orders/reminders', { signal }));
  return { requests: await requests, orders: await orders };
}

/** Customers it is time to remind (specs/response-speed): requests and orders in one list. */
export function useReminders() {
  const load = useCallback((signal: AbortSignal) => loadReminders(signal), []);
  return useQuery(load);
}

export function reminderCount(reminders: Reminders | undefined): number {
  if (!reminders) return 0;
  let count = 0;
  for (const group of reminders.requests) count += group.items.length;
  for (const group of reminders.orders) count += group.items.length;
  return count;
}
