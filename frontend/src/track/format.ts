import { t } from '../i18n';

const LOCALE = 'ru-RU';
const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });
const dayTime = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const money = new Intl.NumberFormat(LOCALE);
const DAY_MS = 86_400_000;

export function formatDay(iso: string): string {
  return day.format(new Date(iso));
}

export function formatDayTime(iso: string): string {
  return dayTime.format(new Date(iso));
}

export function formatRub(sum: number): string {
  return t('track.rub', { sum: money.format(sum) });
}

/** A price or a total; [from] marks the least price, exact after diagnostics: "from 4 500 rub". */
export function formatPrice(sum: number, from: boolean | undefined): string {
  if (!from) return formatRub(sum);
  return t('common.price.from', { price: formatRub(sum) });
}

/** Last day of the warranty: the issue date plus [days]. */
export function warrantyEnd(issuedAt: string, days: number): string {
  return new Date(new Date(issuedAt).getTime() + days * DAY_MS).toISOString();
}

/** +79636564312 as +7 (963) 656-43-12; anything else as it is. */
export function formatPhone(phone: string): string {
  const match = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  if (!match) return phone;
  return `+7 (${match[1]}) ${match[2]}-${match[3]}-${match[4]}`;
}
