import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, employee, openAs, signIn, unique, type Account } from './helpers';

const a = ru.admin;

async function fillLogin(page: Page, account: Account) {
  await page.getByLabel(a.login.username).fill(account.username);
  await page.getByLabel(a.login.password, { exact: true }).fill(account.password);
  await page.getByRole('button', { name: a.login.submit }).click();
}

function menu(page: Page) {
  return page.getByRole('navigation', { name: a.title });
}

test('an order link without a session asks to sign in and then opens that order', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await signIn(page.request, seller);
  const order = await call<{ id: string; number: string }>(page.request, 'POST', 'api/v1/admin/orders', {
    phone: '+7 916 000-11-22',
    pointId: (await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/points'))[0].id,
    deviceName: 'Nokia 3310',
    serviceIds: [],
    problem: 'no sound',
  });
  await page.context().clearCookies();

  await page.goto(`admin/orders/${order.id}`);
  await expect(page.getByRole('heading', { name: a.login.title })).toBeVisible();
  await fillLogin(page, seller);
  await expect(page.getByRole('heading', { name: order.number })).toBeVisible();
  expect(page.url()).toContain(`admin/orders/${order.id}`);
});

test('a new employee changes the temporary password before anything else', async ({ page, baseURL }) => {
  const fresh = await employee(baseURL!, ['MASTER'], false);
  await page.goto('admin');
  await fillLogin(page, fresh);
  await expect(page.getByRole('heading', { name: a.password.title })).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
  const next = unique('new-pass');
  await page.getByLabel(a.password.current).fill(fresh.password);
  await page.getByLabel(a.password.next, { exact: true }).fill(next);
  await page.getByLabel(a.password.repeat).fill(next);
  await page.getByRole('button', { name: a.password.submit }).click();
  await expect(page.getByRole('heading', { name: a.orders.title })).toBeVisible();
});

test('menus of master, seller and administrator differ, other sections say "No access"', async ({
  page,
  baseURL,
}) => {
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master);
  await expect(menu(page).getByRole('link', { name: a.menu.orders })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: a.menu.newOrder })).toHaveCount(0);
  await expect(menu(page).getByRole('link', { name: a.menu.staff })).toHaveCount(0);
  await page.goto('admin/staff');
  await expect(page.getByRole('heading', { name: a.noAccess.title })).toBeVisible();

  await page.context().clearCookies();
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller);
  await expect(menu(page).getByRole('link', { name: a.menu.newOrder })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: a.menu.requests })).toBeVisible();
  await expect(menu(page).getByRole('link', { name: a.menu.staff })).toHaveCount(0);

  await page.context().clearCookies();
  const boss = await employee(baseURL!, ['ADMIN']);
  await openAs(page, boss);
  await expect(menu(page).getByRole('link', { name: a.menu.staff })).toBeVisible();
});

test('a passkey added in Security is asked for at the next sign-in', async ({ page, baseURL }) => {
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
  const user = await employee(baseURL!, ['SELLER']);
  await openAs(page, user, 'admin/security');
  await page.getByLabel(a.security.label).fill('Test laptop');
  await page.getByRole('button', { name: a.security.add }).click();
  await expect(page.getByText('Test laptop')).toBeVisible();

  await page.getByRole('button', { name: a.menu.logout }).click();
  await fillLogin(page, user);
  await expect(page.getByRole('heading', { name: a.login.passkeyTitle })).toBeVisible();
  await page.getByRole('button', { name: a.login.passkeyButton }).click();
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
});
