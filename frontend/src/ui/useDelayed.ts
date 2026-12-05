import { useEffect, useState } from 'react';

/** Waiting shorter than this shows no indicator (AGENTS.md: only real loading, no flashes). */
export const LOADER_DELAY_MS = 300;

/** True once [active] has stayed true for [delayMs]; false again as soon as [active] is false. */
export function useDelayed(active: boolean, delayMs: number = LOADER_DELAY_MS): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setShown(true), delayMs);
    return () => {
      window.clearTimeout(timer);
      setShown(false);
    };
  }, [active, delayMs]);

  return active && shown;
}
