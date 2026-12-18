import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, employee, openAs } from './helpers';

/** Light and dark theme of the admin (specs/admin-theme). */
const a = ru.admin;
const DARK_GROUND = 'rgb(17, 22, 29)';
const WHITE = 'rgb(255, 255, 255)';
/** The site's own light ground (--page). */
const SITE_GROUND = 'rgb(244, 246, 249)';

function narrow(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) <= 640;
}

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** The switch: in the header on a computer, the "Theme" line of "More" on a phone. */
async function choose(page: Page, choice: 'light' | 'dark' | 'auto'): Promise<void> {
  if (narrow(page)) {
    await page.getByRole('navigation', { name: a.menu.bar }).getByRole('link', { name: a.menu.more }).click();
  }
  await page
    .getByRole('group', { name: a.theme.title })
    .getByRole('button', { name: a.theme[choice] })
    .click();
}

test('auto follows the system at once and keeps what was typed', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await page.emulateMedia({ colorScheme: 'light' });
  await openAs(page, seller, 'admin/orders/new');
  expect(await theme(page)).toBe('light');
  await page.getByLabel(a.order.phone).fill('9165551234');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => theme(page)).toBe('dark');
  expect(await ground(page)).toBe(DARK_GROUND);
  await expect(page.getByLabel(a.order.phone)).toHaveValue('(916) 555-12-34');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#11161d');
});

test('an explicit choice beats the system and stays after a reload', async ({ page, baseURL }) => {
  const master = await employee(baseURL!, ['MASTER']);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openAs(page, master);
  await choose(page, 'light');
  expect(await theme(page)).toBe('light');
  await page.reload();
  expect(await theme(page)).toBe('light');
  expect(await ground(page)).toBe(WHITE);
  await choose(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await theme(page)).toBe('dark');
  await expect(
    page.getByRole('group', { name: a.theme.title }).getByRole('button', { name: a.theme.dark }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('the theme is on the page before the admin code runs', async ({ page, baseURL }) => {
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master);
  await choose(page, 'dark');
  // Without the app code only index.html and its small script are left: the first paint.
  await page.route('**/src/main.tsx*', (route) => route.abort());
  await page.reload();
  expect(await theme(page)).toBe('dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#11161d');
});

test('the site and the receipt stay light', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openAs(page, seller);
  await choose(page, 'dark');
  const points = await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/points');
  const order = await call<{ id: string }>(page.request, 'POST', 'api/v1/admin/orders', {
    phone: `+7916${String(Date.now()).slice(-7)}`,
    pointId: points[0].id,
    deviceName: 'Theme test',
    problem: 'Glass',
  });
  await page.goto(`admin/orders/${order.id}/receipt?size=a4`);
  await expect(page.locator('.rc-page')).toBeVisible();
  expect(await ground(page)).toBe(WHITE);
  await expect(page.locator('.rc-page')).toHaveCSS('background-color', WHITE);
  await page.goto('');
  expect(await theme(page)).toBeUndefined();
  expect(await ground(page)).toBe(SITE_GROUND);
});

test('the sign-in screen follows the system too', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('admin');
  await expect(page.getByRole('button', { name: a.login.submit, exact: true })).toBeVisible();
  expect(await theme(page)).toBe('dark');
  expect(await ground(page)).toBe(DARK_GROUND);
});
