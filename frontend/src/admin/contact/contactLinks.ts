import type { components } from '../../api/schema';

export type Channel = NonNullable<components['schemas']['RequestView']['contactChannel']>;

export const CHANNELS: Channel[] = ['PHONE', 'WHATSAPP', 'TELEGRAM'];

/** Messengers open with the text; a call has no text. */
export const MESSENGERS: Channel[] = ['WHATSAPP', 'TELEGRAM'];

/**
 * Link that opens the call or the chat with the customer (decision of 16.12.2026, checked on an iPhone):
 * WhatsApp `wa.me/7XXXXXXXXXX?text=`, Telegram `t.me/+7XXXXXXXXXX?text=`. [phone] is +7XXXXXXXXXX;
 * it goes only into this link in the browser, never into an address of our API.
 */
export function contactLink(channel: Channel, phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '');
  if (channel === 'PHONE') return `tel:+${digits}`;
  const query = text.trim() === '' ? '' : `?text=${encodeURIComponent(text)}`;
  if (channel === 'WHATSAPP') return `https://wa.me/${digits}${query}`;
  return `https://t.me/+${digits}${query}`;
}
