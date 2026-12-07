import { useCallback, useEffect, useRef } from 'react';

/** Server options live 5 minutes; fresh ones are fetched a minute earlier. */
const FRESH_MS = 4 * 60 * 1000;

interface Prepared<T> {
  /** The prepared value if it is still fresh, else a new one (then Safari may need one more press). */
  take: () => Promise<T>;
  /** Fetches the next value after a ceremony ended, successfully or not. */
  done: () => void;
}

/**
 * Passkey options fetched before the press, so the browser window opens right in the click handler:
 * Safari opens it only in direct answer to a press. While a ceremony runs nothing is refetched,
 * because new options on the server would replace the ones the browser is answering.
 */
export function usePrepared<T>(load: () => Promise<T>, enabled: boolean): Prepared<T> {
  const ready = useRef<{ value: T; at: number } | undefined>(undefined);
  const busy = useRef(false);

  const fetchNext = useCallback(() => {
    if (busy.current) return;
    ready.current = undefined;
    load().then(
      (value) => {
        if (!busy.current) ready.current = { value, at: Date.now() };
      },
      () => undefined,
    );
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    fetchNext();
    const timer = window.setInterval(fetchNext, FRESH_MS);
    return () => window.clearInterval(timer);
  }, [enabled, fetchNext]);

  const take = useCallback(async () => {
    busy.current = true;
    const value = ready.current;
    ready.current = undefined;
    if (value && Date.now() - value.at < FRESH_MS) return value.value;
    return load();
  }, [load]);

  const done = useCallback(() => {
    busy.current = false;
    fetchNext();
  }, [fetchNext]);

  return { take, done };
}
