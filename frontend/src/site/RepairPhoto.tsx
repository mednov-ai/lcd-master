import { t } from '../i18n';
import { REPAIR_PHOTOS, type DeviceType } from './repairPhotos';

/** A real photo of a repair of this kind of device; rendered only with the prices open, so it loads on demand. */
export function RepairPhoto({ deviceType }: { deviceType: DeviceType }) {
  const photo = REPAIR_PHOTOS[deviceType];
  return (
    <figure className="panel__photo">
      <img src={photo.src} alt={t(photo.alt)} width={photo.width} height={photo.height} />
      <figcaption>{t(photo.caption)}</figcaption>
    </figure>
  );
}
