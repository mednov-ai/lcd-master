import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { t } from '../i18n';
import { ToastProvider } from '../ui/Toast';
import { useBackButton, useMainButton } from './buttons';
import { loadTelegram, prepare, resetTelegram, type TgWebApp } from './telegram';
import { TgApp } from './TgApp';

function fakeApp(initData = 'user=1&hash=x'): TgWebApp {
  const button = () => ({
    show: vi.fn(),
    hide: vi.fn(),
    onClick: vi.fn(),
    offClick: vi.fn(),
    setText: vi.fn(),
    enable: vi.fn(),
    disable: vi.fn(),
    showProgress: vi.fn(),
    hideProgress: vi.fn(),
  });
  return {
    initData,
    initDataUnsafe: {},
    ready: vi.fn(),
    expand: vi.fn(),
    setHeaderColor: vi.fn(),
    setBackgroundColor: vi.fn(),
    BackButton: button(),
    MainButton: button(),
    requestContact: vi.fn(),
  };
}

function Buttons({ app, back, main }: { app: TgWebApp; back: boolean; main: string | null }) {
  useBackButton(app, back, () => undefined);
  useMainButton(app, main ? { text: main, onClick: () => undefined } : null);
  return null;
}

describe('Telegram bridge', () => {
  beforeEach(() => resetTelegram());
  afterEach(() => {
    cleanup();
    delete window.Telegram;
  });

  it('uses the WebApp already on the page and paints Telegram white', async () => {
    const app = fakeApp();
    window.Telegram = { WebApp: app };
    expect(await loadTelegram()).toBe(app);
    prepare(app);
    expect(app.setHeaderColor).toHaveBeenCalledWith('#ffffff');
    expect(app.setBackgroundColor).toHaveBeenCalledWith('#ffffff');
    expect(app.ready).toHaveBeenCalled();
  });

  it('shows Back only on inner screens and the main button with its text', () => {
    const app = fakeApp();
    const { rerender } = render(<Buttons app={app} back={false} main="Send" />);
    expect(app.BackButton.show).not.toHaveBeenCalled();
    expect(app.MainButton.setText).toHaveBeenCalledWith('Send');
    expect(app.MainButton.show).toHaveBeenCalled();
    rerender(<Buttons app={app} back={true} main={null} />);
    expect(app.BackButton.show).toHaveBeenCalled();
    expect(app.MainButton.hide).toHaveBeenCalled();
  });

  it('opened outside Telegram it explains where to open it', async () => {
    window.Telegram = { WebApp: fakeApp('') };
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/tg']}>
          <TgApp />
        </MemoryRouter>
      </ToastProvider>,
    );
    expect(await screen.findByText(t('tg.outside'))).toBeTruthy();
  });
});
