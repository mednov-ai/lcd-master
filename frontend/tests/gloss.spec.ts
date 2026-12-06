import { expect, test, type Locator, type Page } from '@playwright/test';
import { site, stubSite } from './home-stubs';

/** specs/brand-style: the reflection crosses buttons and the logo only in answer to the visitor. */

const shift = (button: Locator) =>
  button.evaluate((el) => new DOMMatrix(getComputedStyle(el, '::after').transform).m41);

const logoShift = (page: Page) =>
  page
    .locator('.site-hd__brand .gloss__reflection')
    .first()
    .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);

async function open(page: Page) {
  await stubSite(page);
  await page.goto('./?model=apple-iphone-13');
}

test.describe('gloss', () => {
  test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 800,
    'hover is a desktop thing; the phone gets :active',
  );

  test('the reflection crosses a button and the logo on hover, and rests otherwise', async ({ page }) => {
    await open(page);
    const book = page.locator('.site-hd__book');
    const before = await shift(book);
    expect(before).toBeLessThan(0);
    await book.hover();
    await expect.poll(() => shift(book)).toBeGreaterThan(0);

    expect(await logoShift(page)).toBe(0);
    await page.locator('.site-hd__brand').hover();
    await expect.poll(() => logoShift(page)).toBeGreaterThan(0);
  });

  test('a disabled button has no reflection', async ({ page }) => {
    await open(page);
    const send = page.locator('#book').getByRole('button', { name: site.form.send });
    await send.evaluate((el) => el.setAttribute('disabled', ''));
    const display = await send.evaluate((el) => getComputedStyle(el, '::after').display);
    expect(display).toBe('none');
  });

  test('with reduced motion nothing slides, the lacquer stays', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const book = page.locator('.site-hd__book');
    const before = await shift(book);
    await book.hover();
    await page.waitForTimeout(800);
    expect(await shift(book)).toBe(before);
    expect(await book.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');

    await page.locator('.site-hd__brand').hover();
    await page.waitForTimeout(800);
    expect(await logoShift(page)).toBe(0);
  });
});
