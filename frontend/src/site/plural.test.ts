import { describe, expect, it } from 'vitest';
import ru from '../i18n/ru.json';
import { plural } from './plural';

const forms = ru.site.panel.services;

describe('plural', () => {
  it('picks the Russian form by the number', () => {
    expect(plural('site.panel.services', 1)).toBe(forms.one.replace('{n}', '1'));
    expect(plural('site.panel.services', 3)).toBe(forms.few.replace('{n}', '3'));
    expect(plural('site.panel.services', 5)).toBe(forms.many.replace('{n}', '5'));
    expect(plural('site.panel.services', 21)).toBe(forms.one.replace('{n}', '21'));
    expect(plural('site.panel.services', 12)).toBe(forms.many.replace('{n}', '12'));
  });
});
