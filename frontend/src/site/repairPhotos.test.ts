import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { REPAIR_PHOTOS, type DeviceType } from './repairPhotos';

describe('repair photos', () => {
  const types: DeviceType[] = ['PHONE', 'TABLET', 'LAPTOP', 'WATCH'];

  it('have a photo, its size and both texts for every device type', () => {
    for (const type of types) {
      const photo = REPAIR_PHOTOS[type];
      expect(photo.src, type).toBeTruthy();
      expect(photo.width, type).toBeGreaterThan(0);
      expect(photo.height, type).toBeGreaterThan(0);
      expect(t(photo.alt), type).not.toBe(photo.alt);
      expect(t(photo.caption), type).not.toBe(photo.caption);
    }
  });

  it('use a different photo for each device type', () => {
    expect(new Set(types.map((type) => REPAIR_PHOTOS[type].src)).size).toBe(types.length);
  });
});
