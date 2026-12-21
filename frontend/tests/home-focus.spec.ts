import { expect, test, type Page } from '@playwright/test';
import { describeStop, focusPixels, tabStops } from './focus-helpers';
import { site, stubSite } from './home-stubs';

/**
 * The keyboard focus is seen on every control of the home page (specs/brand-style "visible focus"):
 * cut corners clip an outer frame, a burgundy frame is lost on a burgundy or dark ground.
 */
const SEEN = 60;

async function unseen(page: Page): Promise<string[]> {
  // Keyboard mode: from now on focus() draws what Tab would draw.
  await page.keyboard.press('Shift');
  const lost: string[] = [];
  for (const stop of await tabStops(page.locator('body'))) {
    const pixels = await focusPixels(page, stop);
    if (pixels < SEEN) lost.push(`${await describeStop(stop)}: ${pixels}`);
  }
  return lost;
}

test.describe('visible focus', () => {
  test.use({ reducedMotion: 'reduce' });
  test.setTimeout(120_000);

  test('every control of the home page shows the focus', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await expect(page.locator('.quick').first()).toBeVisible();
    await page.locator('.brands__row').getByRole('button', { name: 'Apple' }).click();
    expect(await unseen(page)).toEqual([]);
  });

  test('every control of the open prices shows the focus, ticked or not', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    const panel = page.locator('.panel');
    await panel.getByRole('checkbox', { name: /^Battery,/ }).click();
    await panel.getByRole('button', { name: /Broken screen/ }).click();
    await page.keyboard.press('Shift');
    const lost: string[] = [];
    for (const stop of await tabStops(panel)) {
      const pixels = await focusPixels(page, stop);
      if (pixels < SEEN) lost.push(`${await describeStop(stop)}: ${pixels}`);
    }
    expect(lost).toEqual([]);
  });

  test('the choices of "Contact the master" show the focus', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await page.getByRole('button', { name: new RegExp(site.contactMaster.open) }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Shift');
    const lost: string[] = [];
    for (const stop of await tabStops(sheet)) {
      const pixels = await focusPixels(page, stop);
      if (pixels < SEEN) lost.push(`${await describeStop(stop)}: ${pixels}`);
    }
    expect(lost).toEqual([]);
  });
});
