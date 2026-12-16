import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { masterLink, masterMessage, pickedNames } from './masterMessage';
import type { PublicPrice } from './prices';

const price = (serviceId: string, name: string): PublicPrice => ({ serviceId, name, fromPrice: false });

describe('masterMessage', () => {
  it('names the model and the ticked services', () => {
    const text = masterMessage('iPhone 13', ['A', 'B']);
    expect(text).toBe(t('site.contactMaster.message', { model: 'iPhone 13', services: 'A, B' }));
    expect(text).toContain('iPhone 13');
    expect(text).toContain('A, B');
  });

  it('keeps the model alone when nothing is ticked', () => {
    const text = masterMessage('Galaxy A55', []);
    expect(text).toBe(t('site.contactMaster.messageNoServices', { model: 'Galaxy A55' }));
    expect(text).not.toContain('{services}');
    expect(text).not.toContain(':');
  });
});

describe('pickedNames', () => {
  it('keeps the order of the price list', () => {
    const services = [price('1', 'A'), price('2', 'B'), price('3', 'C')];
    expect(pickedNames(services, ['3', '1'])).toEqual(['A', 'C']);
  });
});

describe('masterLink', () => {
  it('opens the chats of the main phone with the text and calls without it', () => {
    expect(masterLink('WHATSAPP', 'hi there')).toBe('https://wa.me/79636564312?text=hi%20there');
    expect(masterLink('TELEGRAM', 'hi')).toBe('https://t.me/+79636564312?text=hi');
    expect(masterLink('PHONE', 'hi')).toBe('tel:+79636564312');
  });
});
