import { generateKeyPairSync } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { employee, openAs } from './helpers';

const a = ru.admin;

/** A real P-256 browser key, so the server accepts the subscription (it checks the point). */
function browserKey(): string {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' });
  const x = Buffer.from(jwk.x!, 'base64url');
  const y = Buffer.from(jwk.y!, 'base64url');
  return Buffer.concat([Buffer.from([4]), x, y]).toString('base64url');
}

/**
 * The push service of the test browser is not reached from a test, so PushManager answers with a fixed
 * subscription; the service worker, its registration and the notifications are the browser's own.
 */
async function fakePushService(page: Page, endpoint: string, p256dh: string) {
  await page.addInitScript(
    ({ endpoint, p256dh }) => {
      let current: object | null = null;
      const make = (key: ArrayBuffer) => ({
        endpoint,
        options: { applicationServerKey: key, userVisibleOnly: true },
        toJSON: () => ({ endpoint, keys: { p256dh, auth: 'AAAAAAAAAAAAAAAAAAAAAA' } }),
        unsubscribe: async () => {
          current = null;
          return true;
        },
      });
      PushManager.prototype.subscribe = async function (options?: PushSubscriptionOptionsInit) {
        const key = options?.applicationServerKey as Uint8Array;
        current = make(new Uint8Array(key).buffer);
        return current as unknown as PushSubscription;
      };
      PushManager.prototype.getSubscription = async () => current as unknown as PushSubscription | null;
    },
    { endpoint, p256dh },
  );
}

test('a seller turns on notifications and the service worker shows one', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await page.context().grantPermissions(['notifications']);
  await fakePushService(page, `https://fcm.googleapis.com/fcm/send/e2e-${Date.now()}`, browserKey());
  await openAs(page, seller, 'admin/security');

  const block = page.locator('section.adm-section', { has: page.getByRole('heading', { name: a.push.title }) });
  await expect(block).toBeVisible();
  await expect(block.getByText(a.push.none)).toBeVisible();
  await block.getByRole('button', { name: a.push.enable }).click();
  await expect(block.getByText(a.push.enabled)).toBeVisible();
  await expect(block.getByRole('listitem').filter({ hasText: a.push.thisDevice })).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /admin\.webmanifest$/);

  // A message delivered to the worker by DevTools, as the push service would after decryption.
  const cdp = await page.context().newCDPSession(page);
  const registration = new Promise<string>((resolve) => {
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const own = registrations.find((r: { scopeURL: string }) => r.scopeURL.endsWith('/admin/'));
      if (own) resolve(own.registrationId);
    });
  });
  await cdp.send('ServiceWorker.enable');
  const origin = new URL(baseURL!).origin;
  const message = { title: 'E2E', body: 'iPhone 13, Anna', path: 'requests?status=NEW', tag: 'e2e' };
  await cdp.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId: await registration,
    data: JSON.stringify(message),
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        return (await reg.getNotifications()).map((n) => `${n.title}: ${n.body}`);
      }),
    )
    .toContain('E2E: iPhone 13, Anna');

  await block.getByRole('button', { name: a.push.disable }).click();
  await expect(block.getByText(a.push.none)).toBeVisible();
  await expect(block.getByRole('button', { name: a.push.enable })).toBeVisible();
});

test('a master has no notifications block', async ({ page, baseURL }) => {
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master, 'admin/security');
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: a.push.title })).toHaveCount(0);
});
