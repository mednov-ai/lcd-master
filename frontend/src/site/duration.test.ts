import { describe, expect, it } from 'vitest';
import { BAD_DURATION, formatDuration, hoursText, parseHours } from './duration';

describe('repair time', () => {
  it('is shown in hours and minutes', () => {
    expect(formatDuration(30)).toBe('30 мин');
    expect(formatDuration(60)).toBe('1 ч');
    expect(formatDuration(90)).toBe('1 ч 30 мин');
    expect(formatDuration(2880)).toBe('48 ч');
  });

  it('is typed in hours with a comma or a point', () => {
    expect(parseHours('0,5')).toBe(30);
    expect(parseHours(' 1.5 ч')).toBe(90);
    expect(parseHours('720')).toBe(43_200);
    expect(parseHours('')).toBeNull();
  });

  it('refuses zero, more than 720 hours and text', () => {
    for (const bad of ['0', '-1', '721', 'быстро', '1,5,5']) {
      expect(parseHours(bad)).toBe(BAD_DURATION);
    }
  });

  it('goes back to the field as hours without losing minutes', () => {
    expect(hoursText(30)).toBe('0,5');
    expect(hoursText(90)).toBe('1,5');
    expect(hoursText(20)).toBe('0,33');
    expect(parseHours(hoursText(20))).toBe(20);
    expect(hoursText(null)).toBe('');
  });
});
