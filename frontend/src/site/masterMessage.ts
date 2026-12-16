import { t } from '../i18n';
import { contactLink, type Channel } from '../contact/links';
import { MAIN_PHONE } from './contacts';
import type { PublicPrice } from './prices';

/**
 * Text of the visitor's message to the master (specs/site-contact): the model and the ticked services,
 * or the model alone when nothing is ticked. Built in the browser, never sent to our server.
 */
export function masterMessage(model: string, services: string[]): string {
  if (services.length === 0) return t('site.contactMaster.messageNoServices', { model });
  return t('site.contactMaster.message', { model, services: services.join(', ') });
}

/** Names of the ticked services, in the order of the price list. */
export function pickedNames(services: PublicPrice[], picked: string[]): string[] {
  return services.filter((s) => picked.includes(s.serviceId)).map((s) => s.name);
}

/** Link to the service's own WhatsApp, Telegram or phone: the main phone of the site. */
export function masterLink(channel: Channel, text: string): string {
  return contactLink(channel, MAIN_PHONE, channel === 'PHONE' ? '' : text);
}
