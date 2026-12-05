import { unwrap } from '../api/client';
import { tgApi } from './tgApi';

/** The bot gets the contact through its webhook a moment later: ask "who am I" until the phone appears. */
export const LINK_POLL_MS = 1000;
export const LINK_POLL_TRIES = 15;

const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** True when the phone got linked within the wait. */
export async function waitForPhone(): Promise<boolean> {
  for (let attempt = 0; attempt < LINK_POLL_TRIES; attempt++) {
    const me = await unwrap(tgApi.GET('/api/v1/tg/me'));
    if (me.phone) return true;
    await pause(LINK_POLL_MS);
  }
  return false;
}
