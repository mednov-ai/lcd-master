import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, disable, employee, logout, openAs, type Account } from './helpers';

/** Passkeys without typing a name, password or passkey sign-in, the offer (specs/admin-auth). */
const a = ru.admin;
const DATE = /\d{2}\.\d{2}\.\d{4}/;

/**
 * Chrome's virtual authenticator confirms every request at once, as a finger on the sensor would. It also
 * answers the quiet autofill request by itself, as if the employee picked the key in the username field:
 * so the autofill is off unless a test asks for it.
 */
async function authenticator(page: Page, autofill = false) {
  if (!autofill) {
    await page.addInitScript(() => {
      PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
    });
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });
}

async function fillLogin(page: Page, account: Account) {
  await page.getByLabel(a.login.username).fill(account.username);
  await page.getByLabel(a.login.password, { exact: true }).fill(account.password);
  await page.getByRole('button', { name: a.login.submit, exact: true }).click();
}

function keys(page: Page) {
  return page.locator('.adm-list__main');
}

function offer(page: Page) {
  return page.getByRole('region', { name: a.security.passkeys });
}

/** An employee with one passkey, added with one press in Security. */
async function withPasskey(page: Page, baseURL: string): Promise<Account> {
  await authenticator(page);
  const user = await employee(baseURL, ['SELLER']);
  await openAs(page, user, 'admin/security');
  await page.getByRole('button', { name: a.security.add }).click();
  await expect(keys(page)).toHaveCount(1);
  return user;
}

test('one press adds a passkey with a name made up by the site; the name can be changed', async ({
  page,
  baseURL,
}) => {
  await withPasskey(page, baseURL!);
  await expect(page.getByRole('status').filter({ hasText: a.security.added })).toBeVisible();
  await expect(keys(page).first()).toHaveText(DATE);

  await page.getByRole('button', { name: a.security.rename }).click();
  await page.getByLabel(a.security.label).fill('Work laptop');
  await page.getByRole('listitem').getByRole('button', { name: a.security.save }).click();
  await expect(keys(page).first()).toHaveText('Work laptop');
  await page.reload();
  await expect(keys(page).first()).toHaveText('Work laptop');
});

/** Counts passkey windows: a request without "conditional" opens one, the autofill request does not. */
async function countWindows(page: Page) {
  await page.addInitScript(() => {
    const get = navigator.credentials.get.bind(navigator.credentials);
    const w = window as unknown as { passkeyWindows: number };
    w.passkeyWindows = 0;
    navigator.credentials.get = (options) => {
      if (options?.mediation !== 'conditional') w.passkeyWindows += 1;
      return get(options);
    };
  });
}

const windows = (page: Page) =>
  page.evaluate(() => (window as unknown as { passkeyWindows: number }).passkeyWindows);

test('with a saved passkey the password alone signs in, no passkey window opens', async ({
  page,
  baseURL,
}) => {
  const user = await withPasskey(page, baseURL!);
  await countWindows(page);
  await logout(page);
  // On a phone the sign-out is under "More": come back to the page the test expects after signing in.
  await page.goto('admin/security');
  await fillLogin(page, user);
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
  expect(await windows(page)).toBe(0);
});

test('the passkey alone signs in: no username, no password', async ({ page, baseURL }) => {
  await withPasskey(page, baseURL!);
  await logout(page);
  await page.goto('admin/security');
  await expect(page.getByLabel(a.login.username)).toHaveValue('');
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
});

test('a passkey picked in the username autofill signs in', async ({ page, baseURL }) => {
  await authenticator(page, true);
  const user = await employee(baseURL!, ['SELLER']);
  await openAs(page, user, 'admin/security');
  await page.getByRole('button', { name: a.security.add }).click();
  await expect(keys(page)).toHaveCount(1);
  await logout(page);
  // The virtual key answers the autofill request at once, as a pick in the username field would.
  await page.goto('admin/security');
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
});

test('an order link without a session opens that order after the passkey sign-in', async ({
  page,
  baseURL,
}) => {
  await withPasskey(page, baseURL!);
  const point = (await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/points'))[0];
  const order = await call<{ id: string; number: string }>(page.request, 'POST', 'api/v1/admin/orders', {
    phone: '+7 916 000-11-23',
    pointId: point.id,
    deviceName: 'Nokia 3310',
    serviceIds: [],
    problem: 'no sound',
  });
  await logout(page);
  await page.goto(`admin/orders/${order.id}`);
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  await expect(page.getByRole('heading', { name: order.number })).toBeVisible();
  expect(page.url()).toContain(`admin/orders/${order.id}`);
});

test('a closed passkey window is not an error: the password still works', async ({ page, baseURL }) => {
  const user = await withPasskey(page, baseURL!);
  await page.addInitScript(() => {
    const get = navigator.credentials.get.bind(navigator.credentials);
    navigator.credentials.get = (options) => {
      if (options?.mediation === 'conditional') return get(options);
      return Promise.reject(new DOMException('Closed', 'NotAllowedError'));
    };
  });
  await logout(page);
  await page.goto('admin/security');
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  await expect(page.getByRole('button', { name: a.login.passkeyButton })).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await fillLogin(page, user);
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
});

test('the passkey of a disabled employee does not sign in', async ({ page, baseURL }) => {
  const user = await withPasskey(page, baseURL!);
  await logout(page);
  await disable(baseURL!, user.username);
  await page.goto('admin/security');
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  // The server text (messages.properties): the same as for a bad signature, the account is not revealed.
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: a.login.title })).toBeVisible();
});

test('an employee without passkeys is offered one; "Later" hides it until the next sign-in', async ({
  page,
  baseURL,
}) => {
  await authenticator(page);
  const user = await employee(baseURL!, ['MASTER']);
  await openAs(page, user);
  await expect(offer(page)).toBeVisible();
  await offer(page).getByRole('button', { name: a.security.offerLater }).click();
  await expect(offer(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: a.orders.title })).toBeVisible();
  await expect(offer(page)).toHaveCount(0);

  await logout(page);
  await fillLogin(page, user);
  await expect(offer(page)).toBeVisible();
  await offer(page).getByRole('button', { name: a.security.offerCreate }).click();
  await expect(offer(page)).toHaveCount(0);
  await page.goto('admin/security');
  await expect(keys(page)).toHaveCount(1);
});

test('Security does not repeat the offer: it has its own button', async ({ page, baseURL }) => {
  await authenticator(page);
  const user = await employee(baseURL!, ['SELLER']);
  await openAs(page, user, 'admin/security');
  await expect(page.getByRole('button', { name: a.security.add })).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
});
