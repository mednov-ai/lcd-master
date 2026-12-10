import type { MessageKey } from '../i18n';
import laptop from './img/fix-laptop-600.webp';
import phone from './img/fix-phone-720.webp';
import tablet from './img/fix-tablet-720.webp';
import watch from './img/fix-watch-720.webp';
import type { ModelPrices } from './prices';

export type DeviceType = ModelPrices['deviceType'];

export interface RepairPhotoInfo {
  src: string;
  /** Size of the file: the frame is reserved before the photo loads. */
  width: number;
  height: number;
  alt: MessageKey;
  caption: MessageKey;
}

/** One real photo of a repair per device type (tools/site-photos). */
export const REPAIR_PHOTOS: Record<DeviceType, RepairPhotoInfo> = {
  PHONE: {
    src: phone,
    width: 720,
    height: 401,
    alt: 'site.panel.photo.PHONE.alt',
    caption: 'site.panel.photo.PHONE.caption',
  },
  WATCH: {
    src: watch,
    width: 720,
    height: 316,
    alt: 'site.panel.photo.WATCH.alt',
    caption: 'site.panel.photo.WATCH.caption',
  },
  TABLET: {
    src: tablet,
    width: 720,
    height: 540,
    alt: 'site.panel.photo.TABLET.alt',
    caption: 'site.panel.photo.TABLET.caption',
  },
  LAPTOP: {
    src: laptop,
    width: 600,
    height: 375,
    alt: 'site.panel.photo.LAPTOP.alt',
    caption: 'site.panel.photo.LAPTOP.caption',
  },
};
