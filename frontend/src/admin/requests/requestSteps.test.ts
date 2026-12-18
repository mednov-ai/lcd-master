import { describe, expect, it } from 'vitest';
import type { RequestView } from '../orders/model';
import { mainStep } from './requestSteps';

const request = (status: RequestView['status'], orderId?: string) => ({ status, orderId }) as RequestView;

describe('mainStep', () => {
  it('makes an order from an open request', () => {
    expect(mainStep(request('NEW'))).toBe('makeOrder');
    expect(mainStep(request('IN_PROGRESS'))).toBe('makeOrder');
    expect(mainStep(request('WAITING'))).toBe('makeOrder');
  });

  it('opens the order once there is one', () => {
    expect(mainStep(request('DONE', 'o1'))).toBe('openOrder');
  });

  it('reopens a refusal', () => {
    expect(mainStep(request('CANCELLED'))).toBe('reopen');
  });

  it('has nothing for a request done without an order', () => {
    expect(mainStep(request('DONE'))).toBeUndefined();
  });
});
