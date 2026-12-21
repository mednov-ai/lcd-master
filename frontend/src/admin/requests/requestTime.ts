import { t } from '../../i18n';
import { formatWait } from '../speed/duration';

/** Visit times in the request forms: the browser's datetime-local value and back. */

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-12T15:00" in the local time of the browser. */
export function toLocalInput(date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The ISO instant of a datetime-local value, or null when it is empty or broken. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Hour of the default visit: tomorrow at noon. */
const DEFAULT_HOUR = 12;

/** The current visit, or tomorrow at noon. */
export function defaultVisit(current: string | null | undefined, now: Date = new Date()): string {
  if (current) return toLocalInput(new Date(current));
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, DEFAULT_HOUR, 0);
  return toLocalInput(tomorrow);
}

/** A waiting customer is late when the visit time has passed. */
export function isLate(visitAt: string | null | undefined, now: Date = new Date()): boolean {
  return visitAt != null && new Date(visitAt).getTime() < now.getTime();
}

const MINUTE_S = 60;

export interface Wait {
  /** "waits 7 min". */
  text: string;
  /** Longer than the norm of the answer. */
  late: boolean;
}

/**
 * How long a new request nobody took has waited (specs/response-speed). [now] is the clock of the list in
 * milliseconds; without the norm (the server has not told it yet) nothing is late.
 */
export function waitOf(createdAt: string, now: number, normMinutes: number | undefined): Wait {
  const seconds = Math.max(0, (now - Date.parse(createdAt)) / 1000);
  const time = seconds < MINUTE_S ? t('admin.requests.waitsUnderMinute') : formatWait(seconds);
  const late = normMinutes !== undefined && seconds > normMinutes * MINUTE_S;
  return { text: t('admin.requests.waits', { time }), late };
}
