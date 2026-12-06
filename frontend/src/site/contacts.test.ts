import { describe, expect, it } from 'vitest';
import ru from '../i18n/ru.json';
import { POINTS, REPAIR_POINT } from './contacts';

describe('points', () => {
  it('only one point takes repairs, and it is the repair point', () => {
    expect(POINTS.filter((point) => point.offer === 'repair')).toEqual([REPAIR_POINT]);
  });

  it('every point says what it does', () => {
    for (const point of POINTS) expect(ru.site.points[point.org].offer).toBeTruthy();
  });
});
