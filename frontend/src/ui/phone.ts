/**
 * Russian phone numbers in a form (specs/repair-requests): the field keeps the 10 digits after +7,
 * shows them as (963) 656-43-12 and sends +79636564312. Same look as formatPhone in track/format.ts.
 */
export const NATIONAL_DIGITS = 10;
const WITH_COUNTRY = 11;

/** What is not typed yet: the pale rest of the template behind the digits. */
export const PHONE_TEMPLATE = '(___) ___-__-__';

/** 10 or fewer digits as "(963) 656-43-12", as far as they go. */
export function formatNational(digits: string): string {
  if (digits === '') return '';
  let text = `(${digits.slice(0, 3)}`;
  if (digits.length > 3) text += `) ${digits.slice(3, 6)}`;
  if (digits.length > 6) text += `-${digits.slice(6, 8)}`;
  if (digits.length > 8) text += `-${digits.slice(8, 10)}`;
  return text;
}

/** The rest of the template after the typed part, so that both together are as long as a full number. */
export function templateRest(digits: string): string {
  return PHONE_TEMPLATE.slice(formatNational(digits).length);
}

const PHONE_TEXT = /^[0-9+()\s.-]*$/;

/**
 * The national digits in a typed or pasted text: "+7 963 656-43-12", "8 (963) 656 43 12", "89636564312",
 * "9636564312" or a part of a number. Null when the text is not a phone: letters, other signs, more digits.
 */
export function parsePhone(text: string): string | null {
  const clean = text.replace(/[\u00a0\u202f]/g, ' ').trim();
  if (!PHONE_TEXT.test(clean)) return null;
  const plus = clean.startsWith('+');
  if (clean.indexOf('+') > 0 || (plus && !clean.startsWith('+7'))) return null;
  const digits = clean.replace(/\D/g, '');
  if (plus) return digits.length <= WITH_COUNTRY ? digits.slice(1) : null;
  if (digits.length === WITH_COUNTRY && (digits[0] === '7' || digits[0] === '8')) return digits.slice(1);
  return digits.length <= NATIONAL_DIGITS ? digits : null;
}

/** "+7" and the 10 digits, as the server takes it. */
export function fullPhone(digits: string): string {
  return `+7${digits}`;
}

/** The 10 digits of a stored "+79636564312" (or any form parsePhone takes); empty when there is none. */
export function nationalOf(phone: string | null | undefined): string {
  return parsePhone(phone ?? '') ?? '';
}

export function isNationalComplete(digits: string): boolean {
  return digits.length === NATIONAL_DIGITS;
}

/** Position in the shown text right after the [count]-th digit. */
export function caretAfter(count: number, shown: string): number {
  if (count === 0) return shown.startsWith('(') ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < shown.length; i++) {
    if (shown[i] >= '0' && shown[i] <= '9') {
      seen++;
      if (seen === count) return i + 1;
    }
  }
  return shown.length;
}

/** How many digits stand before [position] in the shown text. */
export function digitsBefore(position: number, shown: string): number {
  return shown.slice(0, position).replace(/\D/g, '').length;
}

/** Digits after an edit and the caret, counted in digits. */
export interface PhoneEdit {
  digits: string;
  caret: number;
}

const COUNTRY_CODES = '78';

/** An 11th digit after a leading 7 or 8 means the country code was typed out of habit: it is dropped. */
function withoutCountry(next: string, caret: number): PhoneEdit {
  if (next.length === WITH_COUNTRY && COUNTRY_CODES.includes(next[0])) {
    return { digits: next.slice(1), caret: Math.max(0, caret - 1) };
  }
  return { digits: next, caret };
}

/**
 * Typing or pasting [text] over the digits [start, end). A typed letter or a 12th digit changes nothing
 * (null); a pasted full number replaces the whole field.
 */
export function insertDigits(
  digits: string,
  start: number,
  end: number,
  text: string,
  pasted: boolean,
): PhoneEdit | null {
  let parsed: string | null = null;
  if (pasted) parsed = parsePhone(text);
  else if (/^\d+$/.test(text)) parsed = text;
  if (parsed === null || parsed === '') return null;
  if (pasted && parsed.length === NATIONAL_DIGITS) return { digits: parsed, caret: NATIONAL_DIGITS };
  const next = withoutCountry(digits.slice(0, start) + parsed + digits.slice(end), start + parsed.length);
  return next.digits.length > NATIONAL_DIGITS ? null : next;
}

/** Backspace or Delete over the digits [start, end); with nothing selected, the digit before or after. */
export function removeDigits(digits: string, start: number, end: number, back: boolean): PhoneEdit {
  let from = start;
  let to = end;
  if (from === to) {
    if (back) from = Math.max(0, from - 1);
    else to = Math.min(digits.length, to + 1);
  }
  return { digits: digits.slice(0, from) + digits.slice(to), caret: from };
}
