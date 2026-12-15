import { expect, test } from '@playwright/test';
import { site, stubSite } from './home-stubs';

const link = (page: import('@playwright/test').Page) =>
  page.locator('header').getByRole('link', { name: site.header.admin });

test('a visitor sees no admin link and the site does not ask who is signed in', async ({ page }) => {
  await stubSite(page);
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/auth/')) asked.push(request.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(link(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test('an employee signed in on this device gets the admin link in the header', async ({ page, baseURL }) => {
  await stubSite(page);
  await page.addInitScript(() => localStorage.setItem('lcd.staff', '1'));
  await page.goto('./');
  await expect(link(page)).toBeVisible();
  expect(await link(page).getAttribute('href')).toBe(`${new URL(baseURL!).pathname}admin`);
  const box = (await link(page).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
});
