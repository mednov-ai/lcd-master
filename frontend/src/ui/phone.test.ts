import { describe, expect, it } from 'vitest';
import { formatPhone } from '../track/format';
import {
  caretAfter,
  digitsBefore,
  formatNational,
  fullPhone,
  insertDigits,
  nationalOf,
  parsePhone,
  removeDigits,
  templateRest,
} from './phone';

describe('formatNational', () => {
  it('shows the digits as far as they go', () => {
    expect(formatNational('')).toBe('');
    expect(formatNational('96')).toBe('(96');
    expect(formatNational('9636')).toBe('(963) 6');
    expect(formatNational('9636564')).toBe('(963) 656-4');
    expect(formatNational('963656431')).toBe('(963) 656-43-1');
    expect(formatNational('9636564312')).toBe('(963) 656-43-12');
  });

  it('looks like the phones elsewhere on the site', () => {
    expect(`+7 ${formatNational('9636564312')}`).toBe(formatPhone(fullPhone('9636564312')));
  });

  it('leaves the rest of the template', () => {
    expect(templateRest('')).toBe('(___) ___-__-__');
    expect(formatNational('9636') + templateRest('9636')).toHaveLength(15);
  });
});

describe('parsePhone', () => {
  it('takes the usual ways to write a number', () => {
    expect(parsePhone('+7 963 656-43-12')).toBe('9636564312');
    expect(parsePhone('8 (963) 656 43 12')).toBe('9636564312');
    expect(parsePhone('89636564312')).toBe('9636564312');
    expect(parsePhone('9636564312')).toBe('9636564312');
    expect(parsePhone('+7 963 656')).toBe('963656');
  });

  it('refuses letters, other countries and extra digits', () => {
    expect(parsePhone('call me')).toBeNull();
    expect(parsePhone('96a3')).toBeNull();
    expect(parsePhone('+1 202 555 0100')).toBeNull();
    expect(parsePhone('963656431299')).toBeNull();
    expect(parsePhone('+796365643120')).toBeNull();
  });

  it('reads a stored phone', () => {
    expect(nationalOf('+79636564312')).toBe('9636564312');
    expect(nationalOf(null)).toBe('');
  });
});

describe('editing', () => {
  it('types digits and refuses letters and an 11th digit', () => {
    expect(insertDigits('963', 3, 3, '6', false)).toEqual({ digits: '9636', caret: 4 });
    expect(insertDigits('963', 3, 3, 'a', false)).toBeNull();
    expect(insertDigits('9636564312', 10, 10, '5', false)).toBeNull();
  });

  it('drops a country code typed out of habit', () => {
    expect(insertDigits('8963656431', 10, 10, '2', false)).toEqual({ digits: '9636564312', caret: 10 });
  });

  it('replaces the field with a pasted full number', () => {
    expect(insertDigits('12', 2, 2, '8 (963) 656-43-12', true)).toEqual({ digits: '9636564312', caret: 10 });
    expect(insertDigits('963', 3, 3, 'call me', true)).toBeNull();
    expect(insertDigits('963', 3, 3, '656', true)).toEqual({ digits: '963656', caret: 6 });
  });

  it('removes the digit next to the caret or the selection', () => {
    expect(removeDigits('9636', 4, 4, true)).toEqual({ digits: '963', caret: 3 });
    expect(removeDigits('9636', 0, 0, false)).toEqual({ digits: '636', caret: 0 });
    expect(removeDigits('9636564312', 3, 6, true)).toEqual({ digits: '9634312', caret: 3 });
  });

  it('maps the caret between digits and the shown text', () => {
    const shown = formatNational('9636564');
    expect(caretAfter(3, shown)).toBe(4);
    expect(caretAfter(4, shown)).toBe(7);
    expect(digitsBefore(7, shown)).toBe(4);
    expect(digitsBefore(5, shown)).toBe(3);
  });
});
