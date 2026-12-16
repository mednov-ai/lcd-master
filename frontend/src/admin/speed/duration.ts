import { t } from '../../i18n';

const MINUTE = 60;
const HOUR = 3600;

/** "40 s", "7 min", "1 h 5 min" for waits and response times. */
export function formatWait(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < MINUTE) return t('admin.speed.seconds', { s });
  if (s < HOUR) return t('admin.speed.minutes', { m: Math.floor(s / MINUTE) });
  return t('admin.speed.hours', { h: Math.floor(s / HOUR), m: Math.floor((s % HOUR) / MINUTE) });
}

export function formatShare(share: number | null | undefined): string {
  if (share == null) return t('admin.speed.none');
  return `${Math.round(share * 100)}%`;
}
