import { describe, expect, it } from 'vitest';
import type { RequestView } from './model';
import { fromRequest } from './NewOrderPage';

const REQUEST = {
  id: 'r1',
  phone: '+79161234567',
  name: 'Anna',
  modelName: 'Nokia 3310',
  items: [],
  comment: 'no sound',
  visitPointId: 'p2',
} as unknown as RequestView;

describe('order from a request', () => {
  it('takes the visit point as the intake point', () => {
    expect(fromRequest(REQUEST, undefined)).toMatchObject({
      phone: '+79161234567',
      name: 'Anna',
      problem: 'no sound',
      pointId: 'p2',
      device: { model: null, text: 'Nokia 3310' },
    });
  });

  it('leaves the point empty without a visit, nothing without a request', () => {
    expect(fromRequest({ ...REQUEST, visitPointId: null }, undefined).pointId).toBe('');
    expect(fromRequest(undefined, undefined)).toEqual({});
  });
});
