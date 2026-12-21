import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { t } from '../../i18n';
import { formatWait } from '../speed/duration';

type Waiting = components['schemas']['WaitingView'];

/** How often the widget asks the server while the tab is visible. */
export const WAITING_POLL_MS = 30_000;
const TICK_MS = 1000;

export interface Shown {
  waiting: Waiting;
  /** Server clock minus this device's clock: the timer counts by the server. */
  offset: number;
}

/** New requests nobody took, asked again every 30 s while the tab is visible; off when not [enabled]. */
export function useWaiting(enabled = true): Shown | undefined {
  const [shown, setShown] = useState<Shown>();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    async function poll() {
      if (document.visibilityState !== 'visible') return;
      try {
        const waiting = await unwrap(api.GET('/api/v1/admin/requests/waiting'));
        if (live) setShown({ waiting, offset: Date.parse(waiting.now) - Date.now() });
      } catch {
        // The list itself shows errors; the widget just keeps the last answer.
      }
    }
    void poll();
    const timer = window.setInterval(() => void poll(), WAITING_POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [enabled]);
  return shown;
}

/** How often the cards of the list count their waits again. */
const LIST_TICK_MS = 30_000;

/** The clock of the request list and the norm of the answer, both by the server. */
export interface WaitClock {
  now: number;
  normMinutes: number | undefined;
}

/** One timer for the whole list: every 30 s and on return to the tab (specs/response-speed). */
export function useWaitClock(shown: Shown | undefined): WaitClock {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, LIST_TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return { now: now + (shown?.offset ?? 0), normMinutes: shown?.waiting.normMinutes };
}

function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

/** "Waiting for an answer: 3 · 7 min": red when the oldest new request waits longer than the norm (5 minutes). */
export function WaitingWidget({ shown }: { shown: Shown | undefined }) {
  const oldest = shown?.waiting.oldestCreatedAt;
  const now = useNow(Boolean(oldest));
  if (!shown) return null;
  const { waiting, offset } = shown;
  if (waiting.count === 0 || !oldest) {
    return <p className="adm-waiting">{t('admin.requests.waitingNone')}</p>;
  }
  const seconds = (now + offset - Date.parse(oldest)) / 1000;
  const late = seconds > waiting.normMinutes * 60;
  return (
    <Link
      className={late ? 'adm-waiting adm-waiting--late cut' : 'adm-waiting cut'}
      to="/admin/requests?status=NEW"
    >
      {t('admin.requests.waiting', { count: waiting.count, time: formatWait(seconds) })}
    </Link>
  );
}
