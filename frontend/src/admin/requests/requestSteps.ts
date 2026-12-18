import type { RequestView } from '../orders/model';

/** The step shown first on a phone (specs/admin-mobile); the rest wait under "More". */
export type MainStep = 'openOrder' | 'makeOrder' | 'reopen';

/** Whether the request can still be called, visited or refused. */
export function isOpen(request: RequestView): boolean {
  const status = request.status;
  return status === 'NEW' || status === 'IN_PROGRESS' || status === 'WAITING';
}

/** The order once there is one, the order to make while the request is open, a refusal to reopen. */
export function mainStep(request: RequestView): MainStep | undefined {
  if (request.orderId) return 'openOrder';
  if (isOpen(request)) return 'makeOrder';
  if (request.status === 'CANCELLED') return 'reopen';
  return undefined;
}
