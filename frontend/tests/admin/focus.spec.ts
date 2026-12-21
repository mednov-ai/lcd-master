import { expect, test, type Page } from '@playwright/test';
import { describeStop, focusPixels, tabStops, keyboardMode } from '../focus-helpers';
import { admin, openAs } from './helpers';

/**
 * The keyboard focus is seen on every control of the admin, in the light and the dark theme
 * (specs/brand-style "visible focus"): buttons with cut corners, fields, selects, "pills", links.
 */
const SEEN = 60;
const PAGES = [
  'admin/orders',
  'admin/orders/new',
  'admin/requests',
  'admin/prices/services',
  'admin/security',
];

async function unseen(page: Page): Promise<string[]> {
  // Keyboard mode: from now on focus() draws what Tab would draw.
  await keyboardMode(page);
  const lost: string[] = [];
  const bar = page.locator('.adm-bar');
  for (const stop of await tabStops(page.locator('body'))) {
    // The bottom bar hides while a field has the focus and comes back 0.3 s after (specs/admin-mobile).
    if ((await bar.count()) > 0 && (await stop.evaluate((el) => el.closest('.adm-bar') !== null))) {
      await expect(bar).toBeInViewport();
      await page.waitForTimeout(400);
    }
    const pixels = await focusPixels(page, stop);
    if (pixels < SEEN) lost.push(`${await describeStop(stop)}: ${pixels}`);
  }
  return lost;
}

test.use({ reducedMotion: 'reduce' });

for (const scheme of ['light', 'dark'] as const) {
  test(`the sign-in screen shows the focus on every control, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('admin');
    await expect(page.locator('form').first()).toBeVisible();
    expect(await unseen(page)).toEqual([]);
  });

  test(`the admin shows the focus on every control, ${scheme}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const lost: string[] = [];
    await openAs(page, admin(), PAGES[0]);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('main, .adm-main').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      for (const line of await unseen(page)) lost.push(`${path} ${line}`);
    }
    expect(lost).toEqual([]);
  });
}
