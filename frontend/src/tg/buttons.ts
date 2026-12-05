import { useEffect, useRef } from 'react';
import type { TgWebApp } from './telegram';

/** Telegram's Back button in the header: shown on inner screens, it returns to the list. */
export function useBackButton(app: TgWebApp | null, visible: boolean, onBack: () => void): void {
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });
  useEffect(() => {
    if (!app) return;
    if (!visible) {
      app.BackButton.hide();
      return;
    }
    const click = () => handler.current();
    app.BackButton.onClick(click);
    app.BackButton.show();
    return () => {
      app.BackButton.offClick(click);
      app.BackButton.hide();
    };
  }, [app, visible]);
}

export interface MainAction {
  text: string;
  onClick: () => void;
  disabled?: boolean;
  /** The action waits for the server: Telegram draws its own progress on the button. */
  busy?: boolean;
}

/** Telegram's main button at the bottom: the one main action of the screen, or hidden with null. */
export function useMainButton(app: TgWebApp | null, action: MainAction | null): void {
  const handler = useRef(action?.onClick);
  useEffect(() => {
    handler.current = action?.onClick;
  });
  const text = action?.text;
  const disabled = action?.disabled ?? false;
  const busy = action?.busy ?? false;
  useEffect(() => {
    if (!app || text === undefined) return;
    const button = app.MainButton;
    const click = () => handler.current?.();
    button.setText(text);
    button.onClick(click);
    button.show();
    return () => {
      button.offClick(click);
      button.hide();
    };
  }, [app, text]);
  useEffect(() => {
    if (!app || text === undefined) return;
    if (disabled) app.MainButton.disable();
    else app.MainButton.enable();
    if (busy) app.MainButton.showProgress(false);
    else app.MainButton.hideProgress();
  }, [app, text, disabled, busy]);
}
