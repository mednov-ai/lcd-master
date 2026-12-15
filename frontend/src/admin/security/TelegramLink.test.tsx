import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { t } from '../../i18n';
import { ToastProvider } from '../../ui/Toast';
import { LINK_POLL_MS, TelegramLink } from './TelegramLink';

const roles = vi.hoisted(() => ({ value: ['SELLER'] as string[] }));

vi.mock('../auth/auth', () => ({
  useStaff: () => ({ stage: 'FULL', passkeys: 1, roles: roles.value, mustChangePassword: false }),
  hasRole: (state: { roles: string[] }, ...wanted: string[]) => wanted.some((r) => state.roles.includes(r)),
}));

interface Status {
  available: boolean;
  linked: boolean;
  linkedAt?: string;
}

const LINK = { url: 'https://t.me/lcd_bot?start=staff_abc', expiresAt: '2026-12-11T09:10:00Z' };

function answer(data: unknown) {
  return Promise.resolve({ data, response: new Response(null, { status: 200 }) });
}

function serve(statuses: Status[]) {
  let call = 0;
  const get = vi.spyOn(api, 'GET').mockImplementation((() => {
    const status = statuses[Math.min(call, statuses.length - 1)];
    call += 1;
    return answer(status);
  }) as unknown as typeof api.GET);
  vi.spyOn(api, 'POST').mockImplementation((() => answer(LINK)) as unknown as typeof api.POST);
  vi.spyOn(api, 'DELETE').mockImplementation((() => answer(undefined)) as unknown as typeof api.DELETE);
  return get;
}

async function show() {
  await act(async () => {
    render(
      <ToastProvider>
        <TelegramLink />
      </ToastProvider>,
    );
  });
}

describe('TelegramLink', () => {
  beforeEach(() => {
    roles.value = ['SELLER'];
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('is hidden without the bot', async () => {
    serve([{ available: false, linked: false }]);
    await show();
    expect(screen.queryByText(t('admin.telegram.title'))).toBeNull();
  });

  it('is hidden from a master and asks nothing', async () => {
    roles.value = ['MASTER'];
    const get = serve([{ available: true, linked: false }]);
    await show();
    expect(screen.queryByText(t('admin.telegram.title'))).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('gives a one-time link with a QR code and shows "linked" by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    serve([
      { available: true, linked: false },
      { available: true, linked: true, linkedAt: '2026-12-11T09:02:00Z' },
    ]);
    await show();
    expect(screen.getByText(t('admin.telegram.notLinked'))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.telegram.connect') }));
    });
    expect(screen.getByRole('img', { name: t('admin.telegram.qr') })).toBeTruthy();
    expect(screen.getByRole('link', { name: t('admin.telegram.open') }).getAttribute('href')).toBe(LINK.url);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LINK_POLL_MS);
    });
    expect(screen.getByRole('button', { name: t('admin.telegram.unlink') })).toBeTruthy();
    expect(screen.queryByRole('img', { name: t('admin.telegram.qr') })).toBeNull();
  });

  it('unlinks', async () => {
    serve([
      { available: true, linked: true, linkedAt: '2026-12-11T09:02:00Z' },
      { available: true, linked: false },
    ]);
    await show();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.telegram.unlink') }));
    });
    expect(api.DELETE).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: t('admin.telegram.connect') })).toBeTruthy();
  });
});
