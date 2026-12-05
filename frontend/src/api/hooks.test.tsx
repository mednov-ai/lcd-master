import { act, cleanup, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { ToastProvider } from '../ui/Toast';
import { LOADER_DELAY_MS } from '../ui/useDelayed';
import { ApiError } from './client';
import { STALE_CODE, useQuery, useSubmit } from './hooks';

const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>;

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useQuery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('shows the loader only when loading is slow', async () => {
    const slow = deferred<string>();
    const load = () => slow.promise;
    const { result } = renderHook(() => useQuery(load), { wrapper });
    expect(result.current.loading).toBe(true);
    expect(result.current.showLoader).toBe(false);
    act(() => vi.advanceTimersByTime(LOADER_DELAY_MS));
    expect(result.current.showLoader).toBe(true);
    await act(async () => slow.resolve('done'));
    expect(result.current.data).toBe('done');
    expect(result.current.showLoader).toBe(false);
  });

  it('puts the error into the toast and allows a retry', async () => {
    let calls = 0;
    const load = () => {
      calls += 1;
      if (calls === 1) return Promise.reject(new ApiError(500, 'error.internal', 'Server failed'));
      return Promise.resolve('ok');
    };
    const { result } = renderHook(() => useQuery(load), { wrapper });
    await act(async () => {});
    expect(result.current.error?.message).toBe('Server failed');
    expect(screen.getByRole('alert').textContent).toContain('Server failed');
    await act(async () => result.current.reload());
    expect(result.current.data).toBe('ok');
    expect(result.current.error).toBeUndefined();
  });
});

describe('useSubmit', () => {
  afterEach(cleanup);

  it('returns the result on success', async () => {
    const { result } = renderHook(() => useSubmit(), { wrapper });
    let value: number | undefined;
    await act(async () => {
      value = await result.current.run(() => Promise.resolve(7));
    });
    expect(value).toBe(7);
    expect(result.current.busy).toBe(false);
  });

  it('keeps field errors from the server', async () => {
    const { result } = renderHook(() => useSubmit(), { wrapper });
    const failure = new ApiError(400, 'error.validation', 'Check the form', { phone: 'Wrong number' });
    await act(async () => {
      await result.current.run(() => Promise.reject(failure));
    });
    expect(result.current.fieldErrors).toEqual({ phone: 'Wrong number' });
    expect(result.current.stale).toBe(false);
    expect(screen.getByRole('alert').textContent).toContain('Check the form');
  });

  it('marks a version conflict as stale with its own message', async () => {
    const { result } = renderHook(() => useSubmit(), { wrapper });
    await act(async () => {
      await result.current.run(() => Promise.reject(new ApiError(409, STALE_CODE, 'Stale')));
    });
    expect(result.current.stale).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain(t('error.stale'));
  });
});
