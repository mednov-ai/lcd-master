import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { PhoneField } from './PhoneField';

function Form({ start = '' }: { start?: string }) {
  const [digits, setDigits] = useState(start);
  return (
    <>
      <PhoneField label="Phone" value={digits} onChange={setDigits} />
      <output data-testid="digits">{digits}</output>
    </>
  );
}

function input(): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>('Phone');
}

function before(inputType: string, data: string | null = null) {
  const field = input();
  act(() => {
    field.dispatchEvent(new InputEvent('beforeinput', { inputType, data, cancelable: true, bubbles: true }));
  });
}

function type(text: string) {
  for (const char of text) before('insertText', char);
}

describe('PhoneField', () => {
  afterEach(cleanup);

  it('shows typed digits as a phone and keeps only digits', () => {
    render(<Form />);
    input().focus();
    type('963a656431299');
    expect(input().value).toBe('(963) 656-43-12');
    expect(screen.getByTestId('digits').textContent).toBe('9636564312');
  });

  it('deletes the digit before the caret, past a dash', () => {
    render(<Form start="9636564" />);
    const field = input();
    field.focus();
    field.setSelectionRange(10, 10); // right after the dash
    before('deleteContentBackward');
    expect(field.value).toBe('(963) 654');
  });

  it('turns an autofilled +7 number into the digits', () => {
    render(<Form />);
    fireEvent.change(input(), { target: { value: '+7 963 656-43-12' } });
    expect(screen.getByTestId('digits').textContent).toBe('9636564312');
  });

  it('keeps the input and explains when a pasted text is not a number', () => {
    render(<Form start="963" />);
    before('insertFromPaste', 'call me later');
    expect(input().value).toBe('(963');
    expect(screen.getByRole('alert').textContent).toBe(t('ui.phone.paste'));
  });
});
