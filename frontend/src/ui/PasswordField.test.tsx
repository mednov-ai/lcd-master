import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { PasswordField } from './PasswordField';

describe('PasswordField', () => {
  afterEach(cleanup);

  it('shows and hides the password, keeping the caret', () => {
    render(<PasswordField label="Password" defaultValue="secret12" />);
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    expect(input.type).toBe('password');
    input.focus();
    input.setSelectionRange(2, 5);

    fireEvent.click(screen.getByRole('button', { name: t('ui.password.show') }));
    expect(input.type).toBe('text');
    expect(input.value).toBe('secret12');
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 5]);
    expect(document.activeElement).toBe(input);

    const hide = screen.getByRole('button', { name: t('ui.password.hide') });
    expect(hide.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(hide);
    expect(input.type).toBe('password');
  });

  it('hides the password again when the form is sent', () => {
    render(
      <form onSubmit={(e) => e.preventDefault()}>
        <PasswordField label="Password" defaultValue="x" />
      </form>,
    );
    fireEvent.click(screen.getByRole('button', { name: t('ui.password.show') }));
    const input = screen.getByLabelText<HTMLInputElement>('Password');
    expect(input.type).toBe('text');
    fireEvent.submit(input.form!);
    expect(input.type).toBe('password');
  });
});
