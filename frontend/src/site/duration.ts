import { t } from '../i18n';

/** Same limits as the server (catalog Metadata.Limits). */
const MINUTES_IN_HOUR = 60;
const MAX_HOURS = 720;

export const BAD_DURATION = 'bad';

/** "ch" (hours) after a number: "1,5 ch". */
const HOURS_MARK = '\u0447';
const HOURS = /^\d+(\.\d+)?$/;

/** Repair time for people: 30 -> "30 min", 120 -> "2 h", 90 -> "1 h 30 min" (in Russian). */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_IN_HOUR);
  const rest = minutes % MINUTES_IN_HOUR;
  if (hours === 0) return t('common.duration.minutes', { m: rest });
  if (rest === 0) return t('common.duration.hours', { h: hours });
  return t('common.duration.hoursMinutes', { h: hours, m: rest });
}

/**
 * Hours typed by the administrator, as minutes: "0,5" -> 30, "1.5 ch" -> 90, empty -> null (no time).
 * Zero, more than the limit and text are BAD_DURATION.
 */
export function parseHours(text: string): number | null | typeof BAD_DURATION {
  let cleaned = text.replace(/\s/g, '').toLowerCase().replace(',', '.');
  if (cleaned.endsWith(HOURS_MARK)) cleaned = cleaned.slice(0, -HOURS_MARK.length);
  if (cleaned === '') return null;
  if (!HOURS.test(cleaned)) return BAD_DURATION;
  const hours = Number(cleaned);
  const minutes = Math.round(hours * MINUTES_IN_HOUR);
  if (hours > MAX_HOURS || minutes < 1) return BAD_DURATION;
  return minutes;
}

/** Minutes back as hours for the field: 30 -> "0,5", 90 -> "1,5", 20 -> "0,33". */
export function hoursText(minutes: number | null | undefined): string {
  if (minutes == null) return '';
  const hours = Number((minutes / MINUTES_IN_HOUR).toFixed(2));
  return String(hours).replace('.', ',');
}
