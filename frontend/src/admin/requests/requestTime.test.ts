import { describe, expect, it } from 'vitest';
import { defaultVisit, fromLocalInput, isLate, toLocalInput } from './requestTime';

describe('request visit time', () => {
  it('is tomorrow at noon when there is no visit yet', () => {
    expect(defaultVisit(null, new Date(2026, 11, 31, 18, 40))).toBe('2027-01-01T12:00');
  });

  it('keeps the current visit', () => {
    const at = new Date(2026, 11, 12, 15, 5);
    expect(defaultVisit(at.toISOString())).toBe(toLocalInput(at));
  });

  it('turns the input back into an instant, an empty value into null', () => {
    expect(fromLocalInput('2026-12-12T15:00')).toBe(new Date(2026, 11, 12, 15, 0).toISOString());
    expect(fromLocalInput('')).toBeNull();
  });

  it('marks a customer late only after the visit time', () => {
    const now = new Date(2026, 11, 12, 15, 0);
    expect(isLate(new Date(2026, 11, 12, 14, 59).toISOString(), now)).toBe(true);
    expect(isLate(new Date(2026, 11, 12, 15, 1).toISOString(), now)).toBe(false);
    expect(isLate(null, now)).toBe(false);
  });
});
