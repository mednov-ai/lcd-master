/** The part of Telegram.WebApp the mini app uses (core.telegram.org/bots/webapps). */
export interface TgBackButton {
  show(): void;
  hide(): void;
  onClick(handler: () => void): void;
  offClick(handler: () => void): void;
}

export interface TgMainButton extends TgBackButton {
  setText(text: string): void;
  enable(): void;
  disable(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
}

export interface TgWebApp {
  initData: string;
  initDataUnsafe: { start_param?: string };
  ready(): void;
  expand(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  BackButton: TgBackButton;
  MainButton: TgMainButton;
  /** Asks the user to share his phone with the bot; [done] gets whether he agreed. */
  requestContact(done?: (shared: boolean) => void): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

/** Official SDK; loaded only by the mini app, never by the site or the admin. */
export const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';

/** The brand is light: Telegram's dark theme is not inherited (design.md). */
const WHITE = '#ffffff';

let loading: Promise<TgWebApp | null> | undefined;

/** Loads the SDK once; null when the page is opened outside Telegram or the script fails. */
export function loadTelegram(): Promise<TgWebApp | null> {
  if (loading) return loading;
  loading = new Promise((resolve) => {
    if (window.Telegram?.WebApp) {
      resolve(window.Telegram.WebApp);
      return;
    }
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return loading;
}

/** Light header and background, then tell Telegram the app is ready. */
export function prepare(app: TgWebApp): void {
  app.setHeaderColor(WHITE);
  app.setBackgroundColor(WHITE);
  app.ready();
  app.expand();
}

/** Launch data of this session, sent with every mini-app API call; empty outside Telegram. */
let initData = '';

export function setInitData(value: string): void {
  initData = value;
}

export function getInitData(): string {
  return initData;
}

/** Test hook: forget the loaded SDK. */
export function resetTelegram(): void {
  loading = undefined;
  initData = '';
}
