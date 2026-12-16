import { describe, expect, it } from 'vitest';
import { primaryNext, stageIndex } from './stages';

describe('order stages on a phone', () => {
  it('offers Ready first to a master in repair', () => {
    expect(primaryNext('IN_REPAIR', ['MASTER'])).toBe('READY');
  });

  it('moves a waiting order on to the repair', () => {
    expect(primaryNext('AWAITING_PART', ['SELLER'])).toBe('IN_REPAIR');
    expect(primaryNext('ACCEPTED', ['ADMIN'])).toBe('DIAGNOSTICS');
  });

  it('has no button step for a ready or closed order: issuing has its own form', () => {
    expect(primaryNext('READY', ['SELLER'])).toBeUndefined();
    expect(primaryNext('ISSUED', ['ADMIN'])).toBeUndefined();
  });

  it('puts the waiting statuses on the stage they wait in', () => {
    expect(stageIndex('AWAITING_APPROVAL')).toBe(stageIndex('DIAGNOSTICS'));
    expect(stageIndex('AWAITING_PART')).toBe(stageIndex('IN_REPAIR'));
    expect(stageIndex('ISSUED_UNREPAIRED')).toBe(4);
  });
});
