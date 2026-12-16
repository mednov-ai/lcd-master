import type { Role } from '../auth/auth';
import { nextStatuses, type OrderStatus } from './model';

/** Stages of the strip on the phone: the waiting statuses belong to the stage they wait in. */
export const STAGES = ['ACCEPTED', 'DIAGNOSTICS', 'IN_REPAIR', 'READY', 'ISSUED'] as const;
export type Stage = (typeof STAGES)[number];

const STAGE_OF: Record<OrderStatus, Stage> = {
  ACCEPTED: 'ACCEPTED',
  DIAGNOSTICS: 'DIAGNOSTICS',
  AWAITING_APPROVAL: 'DIAGNOSTICS',
  AWAITING_PART: 'IN_REPAIR',
  IN_REPAIR: 'IN_REPAIR',
  READY: 'READY',
  REFUSED: 'READY',
  ISSUED: 'ISSUED',
  ISSUED_UNREPAIRED: 'ISSUED',
};

export function stageIndex(status: OrderStatus): number {
  return STAGES.indexOf(STAGE_OF[status]);
}

/** The usual next step of the repair; issuing has its own form, so READY has none here. */
const USUAL_NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  ACCEPTED: 'DIAGNOSTICS',
  DIAGNOSTICS: 'IN_REPAIR',
  AWAITING_APPROVAL: 'IN_REPAIR',
  AWAITING_PART: 'IN_REPAIR',
  IN_REPAIR: 'READY',
};

/** The one button shown first on a phone, when this employee may take that step. */
export function primaryNext(status: OrderStatus, roles: Role[]): OrderStatus | undefined {
  const usual = USUAL_NEXT[status];
  if (usual && nextStatuses(status, roles).includes(usual)) return usual;
  return undefined;
}
