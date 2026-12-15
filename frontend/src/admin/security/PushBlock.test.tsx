import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { t } from '../../i18n';
import { ToastProvider } from '../../ui/Toast';
import { PushBlock } from './PushBlock';

const roles = vi.hoisted(() => ({ value: ['SELLER'] as string[] }));
const browser = vi.hoisted(() => ({
  support: 'ready' as string,
  subscription: null as object | null,
  own: null as string | null,
  keyChanged: false,
}));

vi.mock('../auth/auth', () => ({
  useStaff: () => ({ stage: 'FULL', passkeys: 1, roles: roles.value, mustChangePassword: false }),
  hasRole: (state: { roles: string[] }, ...wanted: string[]) => wanted.some((r) => state.roles.includes(r)),
}));

vi.mock('./push', () => ({
  pushSupport: () => browser.support,
  currentSubscription: vi.fn(async () => browser.subscription),
  keyChanged: () => browser.keyChanged,
  ownDevice: () => browser.own,
  rememberDevice: vi.fn((id: string) => {
    browser.own = id;
  }),
  forgetDevice: vi.fn(),
  subscribe: vi.fn(async () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'P', auth: 'A' } })),
  unsubscribe: vi.fn(async () => undefined),
}));

const KEY = 'BKey';
const DEVICE = { id: 'd1', name: 'Mac · Safari', createdAt: '2026-12-15T10:00:00Z' };

function answer(data: unknown, status = 200) {
  return Promise.resolve({ data, response: new Response(null, { status }) });
}

function serve(devices: (typeof DEVICE)[], available = true) {
  const get = vi
    .spyOn(api, 'GET')
    .mockImplementation((() => answer({ available, publicKey: KEY, devices })) as unknown as typeof api.GET);
  const post = vi.spyOn(api, 'POST').mockImplementation(((path: string) =>
    path.endsWith('/test') ? answer({ sent: 1 }) : answer(DEVICE, 201)) as unknown as typeof api.POST);
  const del = vi.spyOn(api, 'DELETE').mockImplementation((() => answer(undefined, 204)) as unknown as typeof api.DELETE);
  return { get, post, del };
}

async function show() {
  await act(async () => {
    render(
      <ToastProvider>
        <PushBlock />
      </ToastProvider>,
    );
  });
}

describe('PushBlock', () => {
  beforeEach(() => {
    roles.value = ['SELLER'];
    Object.assign(browser, { support: 'ready', subscription: null, own: null, keyChanged: false });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('is hidden from a master and asks nothing', async () => {
    roles.value = ['MASTER'];
    const { get } = serve([]);
    await show();
    expect(screen.queryByText(t('admin.push.title'))).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('is hidden while the server has no keys', async () => {
    serve([], false);
    await show();
    expect(screen.queryByText(t('admin.push.title'))).toBeNull();
  });

  it('tells how to add the admin to the home screen in Safari on an iPhone', async () => {
    browser.support = 'ios-browser';
    serve([]);
    await show();
    expect(screen.getByText(t('admin.push.ios'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('admin.push.enable') })).toBeNull();
  });

  it('says how to allow notifications when they are denied', async () => {
    browser.support = 'denied';
    serve([]);
    await show();
    expect(screen.getByText(t('admin.push.denied'))).toBeTruthy();
  });

  it('enables this device with the server key', async () => {
    const { post } = serve([]);
    await show();
    expect(screen.getByText(t('admin.push.none'))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.push.enable') }));
    });
    const push = await import('./push');
    expect(push.subscribe).toHaveBeenCalledWith(KEY);
    expect(post).toHaveBeenCalledWith('/api/v1/admin/push/devices', {
      body: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'P', auth: 'A' } },
    });
    expect(push.rememberDevice).toHaveBeenCalledWith('d1');
  });

  it('shows this device, turns it off and sends a test', async () => {
    browser.subscription = {};
    browser.own = 'd1';
    const { post, del } = serve([DEVICE]);
    await show();
    expect(screen.getByText(t('admin.push.enabled'))).toBeTruthy();
    expect(screen.getByText(new RegExp(t('admin.push.thisDevice')))).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.push.test') }));
    });
    expect(post).toHaveBeenCalledWith('/api/v1/admin/push/test');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: t('admin.push.disable') }));
    });
    expect(del).toHaveBeenCalledWith('/api/v1/admin/push/devices/{id}', { params: { path: { id: 'd1' } } });
    const push = await import('./push');
    expect(push.unsubscribe).toHaveBeenCalled();
  });

  it('subscribes again without a question when the server key changed', async () => {
    browser.subscription = {};
    browser.own = 'd1';
    browser.keyChanged = true;
    const { post, del } = serve([DEVICE]);
    await show();
    expect(del).toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith('/api/v1/admin/push/devices', expect.anything());
  });
});
