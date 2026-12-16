import { useEffect } from 'react';

/**
 * Reloads when the employee comes back to the tab, after the messenger or the call. Not right after the tap:
 * a request taken by the tap would leave the "New" list together with the window that holds the text.
 */
export function useReloadOnReturn(reload: () => void): void {
  useEffect(() => {
    function back() {
      if (document.visibilityState === 'visible') reload();
    }
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);
}
