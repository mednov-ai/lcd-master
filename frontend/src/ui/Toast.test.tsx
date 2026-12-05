import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorText, unwrap } from '../api/client';
import { t } from '../i18n';
import { TOAST_MS, ToastProvider, useToast } from './Toast';

function Trigger({ text }: { text: string }) {
  const { showError } = useToast();
  return <button onClick={() => showError(text)}>go</button>;
}

describe('error toast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the error at the bottom and hides it after a while', () => {
    render(
      <ToastProvider>
        <Trigger text="Model not found" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByRole('alert').textContent).toContain('Model not found');

    act(() => vi.advanceTimersByTime(TOAST_MS - 1));
    expect(screen.queryByRole('alert')).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('can be closed by hand', () => {
    render(
      <ToastProvider>
        <Trigger text="x" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    fireEvent.click(screen.getByLabelText(t('common.close')));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a new error restarts the timer', () => {
    render(
      <ToastProvider>
        <Trigger text="again" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(TOAST_MS - 100));
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(TOAST_MS - 100));
    expect(screen.queryByRole('alert')).not.toBeNull();
  });
});

describe('api errors', () => {
  const response = (status: number) => new Response(null, { status });

  it('keeps the server code, text and field texts', async () => {
    const call = Promise.resolve({
      error: { code: 'request.phone.invalid', message: 'server text', fields: { phone: 'field text' } },
      response: response(400),
    });
    const e = await unwrap(call).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).code).toBe('request.phone.invalid');
    expect((e as ApiError).fields.phone).toBe('field text');
    expect(errorText(e)).toBe('server text');
  });

  it('network failure gets a text from the dictionary', async () => {
    const e = await unwrap(Promise.reject(new TypeError('fetch failed'))).catch((x: unknown) => x);
    expect(errorText(e)).toBe(t('error.network'));
  });

  it('unknown error body falls back to the generic text', async () => {
    const e = await unwrap(Promise.resolve({ error: 'oops', response: response(502) })).catch(
      (x: unknown) => x,
    );
    expect(errorText(e)).toBe(t('error.generic'));
  });

  it('dictionary resolves keys', () => {
    expect(t('common.close')).not.toBe('common.close');
  });
});
