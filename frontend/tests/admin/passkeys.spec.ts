import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { employee, openAs, type Account, logout } from './helpers';

/** Passkeys without typing a name, the automatic window after the password, the offer (specs/admin-auth). */
const a = ru.admin;
const DATE = /\d{2}\.\d{2}\.\d{4}/;

/** Chrome's virtual authenticator confirms every request at once, as a finger on the sensor would. */
async function authenticator(page: Page) {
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
  await page.getByRole('button', { name: a.login.submit }).click();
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

test('after the password the passkey window opens by itself', async ({ page, baseURL }) => {
  const user = await withPasskey(page, baseURL!);
  await logout(page);
  // On a phone the sign-out is under "More": come back to the page the test expects after signing in.
  await page.goto('admin/security');
  await fillLogin(page, user);
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
  await expect(page.getByRole('button', { name: a.login.passkeyButton })).toHaveCount(0);
});

test('when the browser refuses the automatic window, the button signs in', async ({ page, baseURL }) => {
  const user = await withPasskey(page, baseURL!);
  // Safari refuses a passkey window that is not opened by a press: the first request fails the same way.
  await page.addInitScript(() => {
    const get = navigator.credentials.get.bind(navigator.credentials);
    let first = true;
    navigator.credentials.get = (options) => {
      if (!first) return get(options);
      first = false;
      return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
    };
  });
  await logout(page);
  await page.goto('admin/security');
  await fillLogin(page, user);
  await expect(page.getByRole('heading', { name: a.login.passkeyTitle })).toBeVisible();
  await expect(page.getByText(a.login.passkeyRetry)).toBeVisible();
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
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
