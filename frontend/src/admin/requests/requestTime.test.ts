import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import { defaultVisit, fromLocalInput, isLate, toLocalInput, waitOf } from './requestTime';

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

describe('how long a new request waits', () => {
  const created = '2026-12-21T09:00:00Z';
  const after = (seconds: number) => Date.parse(created) + seconds * 1000;
  const waits = (time: string) => t('admin.requests.waits', { time });

  it('is "under a minute" at first', () => {
    const wait = waitOf(created, after(40), 5);
    expect(wait.text).toBe(waits(t('admin.requests.waitsUnderMinute')));
    expect(wait.late).toBe(false);
  });

  it('counts minutes and turns late after the norm', () => {
    expect(waitOf(created, after(4 * 60 + 59), 5)).toEqual({
      text: waits(t('admin.speed.minutes', { m: 4 })),
      late: false,
    });
    expect(waitOf(created, after(7 * 60 + 20), 5)).toEqual({
      text: waits(t('admin.speed.minutes', { m: 7 })),
      late: true,
    });
  });

  it('counts hours and minutes', () => {
    expect(waitOf(created, after(72 * 60), 5).text).toBe(waits(t('admin.speed.hours', { h: 1, m: 12 })));
  });

  it('is never late without the norm and never negative on a clock behind', () => {
    expect(waitOf(created, after(3600), undefined).late).toBe(false);
    expect(waitOf(created, after(-30), 5).text).toBe(waits(t('admin.requests.waitsUnderMinute')));
  });
});
