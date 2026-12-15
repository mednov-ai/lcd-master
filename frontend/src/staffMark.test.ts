import { afterEach, describe, expect, it } from 'vitest';
import { isStaffMarked, markStaff } from './staffMark';

describe('staff mark', () => {
  afterEach(() => localStorage.clear());

  it('is off for a visitor', () => {
    expect(isStaffMarked()).toBe(false);
  });

  it('is set by a sign-in and removed by a sign-out', () => {
    markStaff(true);
    expect(isStaffMarked()).toBe(true);
    markStaff(false);
    expect(isStaffMarked()).toBe(false);
  });
});
