import { expect, test } from '@playwright/test';
import { admin, openAs } from './helpers';

/** specs/brand-style: the slanted bar slides to the tab the administrator opens. */
test('the tab bar slides to the opened tab', async ({ page }) => {
  await openAs(page, admin(), 'admin/prices');
  const bar = page.locator('.adm-tabs .tab-bar');
  await expect(bar).toHaveAttribute('data-ready', '');
  const x = () => bar.evaluate((el) => Math.round(new DOMMatrix(getComputedStyle(el).transform).m41));
  const start = await x();

  await page.locator('.adm-tabs__item').nth(1).click();
  const path: number[] = [];
  for (let i = 0; i < 12; i++) {
    path.push(await x());
    await page.waitForTimeout(30);
  }
  const end = path[path.length - 1];
  expect(end).toBeGreaterThan(start);
  // On the way, not a jump: there are spots between the old tab and the new one.
  expect(path.filter((p) => p > start && p < end).length).toBeGreaterThan(0);
});
