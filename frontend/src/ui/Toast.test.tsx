import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorText, unwrap } from '../api/client';
import { t } from '../i18n';
import { TOAST_MAX_MS, TOAST_MS, toastMs, ToastProvider, useToast } from './Toast';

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

describe('how long a toast stays', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function Sticky({ text, sticky }: { text: string; sticky: boolean }) {
    const { showError, showMessage } = useToast();
    return (
      <>
        <button onClick={() => showError(text, { sticky })}>go</button>
        <button onClick={() => showMessage('Saved')}>next</button>
      </>
    );
  }

  it('grows with the text: 60 ms a character, from 5 to 12 seconds', () => {
    expect(toastMs('Short')).toBe(TOAST_MS);
    expect(toastMs('x'.repeat(100))).toBe(6000);
    expect(toastMs('x'.repeat(150))).toBe(9000);
    expect(toastMs('x'.repeat(1000))).toBe(TOAST_MAX_MS);
  });

  it('a long text is still there after 5 seconds and hides when its time is over', () => {
    const text = 'x'.repeat(150);
    render(
      <ToastProvider>
        <Trigger text={text} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(TOAST_MS + 1000));
    expect(screen.queryByRole('alert')).not.toBeNull();
    act(() => vi.advanceTimersByTime(toastMs(text)));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a sticky error stays past any timer and goes by the cross', () => {
    render(
      <ToastProvider>
        <Sticky text="Someone saved first" sticky />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    act(() => vi.advanceTimersByTime(15_000));
    expect(screen.queryByRole('alert')).not.toBeNull();
    fireEvent.click(screen.getByLabelText(t('common.close')));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a sticky error goes by Esc and when the next toast comes', () => {
    render(
      <ToastProvider>
        <Sticky text="Someone saved first" sticky />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(screen.getByText('go'));
    fireEvent.click(screen.getByText('next'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Saved');
    // The next one is an ordinary toast again.
    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(screen.queryByRole('status')).toBeNull();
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
