import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, employee, openAs, signIn, unique, type Account } from './helpers';

const a = ru.admin;

async function fillLogin(page: Page, account: Account) {
  await page.getByLabel(a.login.username).fill(account.username);
  await page.getByLabel(a.login.password, { exact: true }).fill(account.password);
  await page.getByRole('button', { name: a.login.submit, exact: true }).click();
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

test('the eye shows the typed password and the sign-in works with it shown', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await page.goto('admin');
  const password = page.getByLabel(a.login.password, { exact: true });
  await page.getByLabel(a.login.username).fill(seller.username);
  await password.fill(seller.password);
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: ru.ui.password.show }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue(seller.password);
  await page.getByRole('button', { name: ru.ui.password.hide }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: ru.ui.password.show }).click();
  await page.getByRole('button', { name: a.login.submit, exact: true }).click();
  await expect(page.getByRole('heading', { name: a.orders.title })).toBeVisible();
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
}, info) => {
  test.skip(info.project.name !== 'desktop', 'the bottom bar of a phone is checked in mobile.spec.ts');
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
