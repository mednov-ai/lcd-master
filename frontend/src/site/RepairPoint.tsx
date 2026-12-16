import { t, type MessageKey } from '../i18n';
import { ANCHORS, PICK_POINT_EVENT, REPAIR_POINT, type Point } from './contacts';

/** Texts of a point: the short title, the full address with the city and district, the note and the offer. */
export const pointText = (org: Point['org'], part: 'title' | 'address' | 'note' | 'offer') =>
  t(`site.points.${org}.${part}` as MessageKey);

/** Scrolls to the addresses (the link does that) and marks the point on the map. */
function pickRepairPoint() {
  window.dispatchEvent(new CustomEvent(PICK_POINT_EVENT, { detail: REPAIR_POINT.org }));
}

/** "Repairs at Sovkhoznaya, 18": where to bring the device, next to booking. */
export function RepairPoint({ className }: { className?: string }) {
  return (
    <p className={className ? `repair-pt ${className}` : 'repair-pt'}>
      {t('site.repairPoint.lead')}{' '}
      <a href={`#${ANCHORS.addresses}`} onClick={pickRepairPoint}>
        {pointText(REPAIR_POINT.org, 'title')}
      </a>
    </p>
  );
}
