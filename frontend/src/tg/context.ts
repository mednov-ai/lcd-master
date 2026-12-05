import { createContext, useContext } from 'react';
import type { TgWebApp } from './telegram';

/** Telegram.WebApp of this launch; null outside Telegram. */
export const TgContext = createContext<TgWebApp | null>(null);

export function useTelegram(): TgWebApp | null {
  return useContext(TgContext);
}

/** Root of the mini app inside the SPA, for links and Back. */
export const TG_ROOT = '/tg';
