import { describe, expect, it } from 'vitest';
import { contactLink } from '../../contact/links';
import { fillTemplate, fromRussian, toRussian } from './template';

describe('contact links', () => {
  it('builds a call, WhatsApp and Telegram link from +7XXXXXXXXXX', () => {
    expect(contactLink('PHONE', '+79636564312')).toBe('tel:+79636564312');
    expect(contactLink('WHATSAPP', '+79636564312', 'Hi & bye?')).toBe(
      'https://wa.me/79636564312?text=Hi%20%26%20bye%3F',
    );
    expect(contactLink('TELEGRAM', '+79636564312', 'A b')).toBe('https://t.me/+79636564312?text=A%20b');
    expect(contactLink('WHATSAPP', '+79636564312', '  ')).toBe('https://wa.me/79636564312');
  });
});

describe('templates', () => {
  const body = 'Hello, {name}! Repair of {model}: {problem}, {price}. We are at {address}.';

  it('fills every placeholder', () => {
    const text = fillTemplate(body, {
      name: 'Alex',
      model: 'iPhone 14 Pro',
      problem: 'screen',
      price: 'from 14 900',
      address: 'Sovkhoznaya 18',
    });
    expect(text).toBe('Hello, Alex! Repair of iPhone 14 Pro: screen, from 14 900. We are at Sovkhoznaya 18.');
  });

  it('drops empty placeholders without empty brackets and extra signs', () => {
    expect(fillTemplate(body, { model: 'Pixel 8', problem: 'battery', address: 'A' })).toBe(
      'Hello! Repair of Pixel 8: battery. We are at A.',
    );
    expect(fillTemplate('Order {number} ({model}).', { number: 'Z-1' })).toBe('Order Z-1.');
    expect(fillTemplate('{problem}, {price}', { price: '500' })).toBe('500');
    expect(fillTemplate(body, { address: 'A' })).toBe('Hello! Repair of. We are at A.');
  });

  it('keeps unknown placeholders for the server to reject', () => {
    expect(fillTemplate('Hi {nmae}', {})).toBe('Hi {nmae}');
  });

  it('turns placeholders into Russian words and back', () => {
    const russian = toRussian('{name}, {total}');
    expect(russian).not.toContain('{name}');
    expect(fromRussian(russian)).toBe('{name}, {total}');
  });
});
