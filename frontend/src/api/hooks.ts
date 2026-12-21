import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n';
import { useToast } from '../ui/Toast';
import { useDelayed } from '../ui/useDelayed';
import { ApiError } from './client';

/** Code of the version conflict (someone else saved the record first). */
export const STALE_CODE = 'error.stale';

export function isStale(e: unknown): boolean {
  return e instanceof ApiError && e.code === STALE_CODE;
}

function asApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  return new ApiError(0, 'error.internal', t('error.generic'));
}

export interface Query<T> {
  data: T | undefined;
  error: ApiError | undefined;
  loading: boolean;
  /** True only when loading lasts longer than ~300 ms: show the loader then. */
  showLoader: boolean;
  reload: () => void;
}

/**
 * Loads data when [load] changes; wrap [load] in useCallback with its own inputs.
 * Errors go to the toast and stay in `error` for an inline retry.
 */
export function useQuery<T>(load: (signal: AbortSignal) => Promise<T>): Query<T> {
  const { showError } = useToast();
  const [attempt, setAttempt] = useState(0);
  // What the last finished request was for; loading is "the current request has not finished yet".
  const [settled, setSettled] = useState<Settled<T>>();

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setSettled({ load, attempt, data: result });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        const apiError = asApiError(e);
        setSettled((previous) => ({ load, attempt, data: previous?.data, error: apiError }));
        showError(apiError.message);
      });
    return () => controller.abort();
  }, [load, attempt, showError]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const loading = settled === undefined || settled.load !== load || settled.attempt !== attempt;
  const showLoader = useDelayed(loading);
  return { data: settled?.data, error: loading ? undefined : settled.error, loading, showLoader, reload };
}

interface Settled<T> {
  load: (signal: AbortSignal) => Promise<T>;
  attempt: number;
  data?: T;
  error?: ApiError;
}

export interface Submit {
  busy: boolean;
  /** Server texts for bad fields, by field name; show them next to the fields. */
  fieldErrors: Record<string, string>;
  /** Someone else changed the record: offer "Refresh"; the user's input stays in the form. */
  stale: boolean;
  /** Runs [action]; returns its result, or undefined when it failed (the error is already shown). */
  run: <T>(action: () => Promise<T>) => Promise<T | undefined>;
  clearErrors: () => void;
}

/** State of one form submit: busy flag, field errors and the version conflict. */
export function useSubmit(): Submit {
  const { showError } = useToast();
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stale, setStale] = useState(false);

  const clearErrors = useCallback(() => {
    setFieldErrors({});
    setStale(false);
  }, []);

  const run = useCallback(
    async <T>(action: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true);
      setFieldErrors({});
      try {
        const result = await action();
        setStale(false);
        return result;
      } catch (e) {
        const apiError = asApiError(e);
        if (isStale(apiError)) {
          setStale(true);
          // The text says what to do next: it stays until it is closed.
          showError(t('error.stale'), { sticky: true });
        } else {
          setFieldErrors(apiError.fields);
          showError(apiError.message);
        }
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [showError],
  );

  return { busy, fieldErrors, stale, run, clearErrors };
}
