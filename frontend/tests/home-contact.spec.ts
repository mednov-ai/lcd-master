import { expect, test, type Page } from '@playwright/test';
import { site, stubSite, SYMPTOM } from './home-stubs';

const texts = site.contactMaster;
const pickIphone = (page: Page) =>
  page.locator('.quick').first().getByRole('button', { name: 'iPhone 13' }).click();
const openButton = (page: Page) => page.getByRole('button', { name: texts.open });
const sheet = (page: Page) => page.getByRole('dialog', { name: texts.sheetTitle });

test.describe('contact the master', () => {
  test('the block shows only with a model, the dialog never opens by itself', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await expect(page.getByText(texts.title)).toHaveCount(0);
    await pickIphone(page);
    await expect(page.getByText(texts.title)).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(sheet(page)).toBeHidden();
  });

  test('WhatsApp and Telegram open the main phone with the model and the ticked service', async ({
    page,
  }) => {
    await stubSite(page);
    const api: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/api/')) api.push(r.url());
    });
    await page.goto('./');
    await pickIphone(page);
    await page.getByRole('button', { name: SYMPTOM.screen }).click();
    await openButton(page).click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page)).toContainText('iPhone 13');

    const whatsapp = sheet(page).getByRole('link', { name: new RegExp(texts.whatsapp) });
    const telegram = sheet(page).getByRole('link', { name: new RegExp(texts.telegram) });
    const call = sheet(page).getByRole('link', { name: new RegExp(texts.call) });
    const wa = new URL((await whatsapp.getAttribute('href')) ?? '');
    expect(wa.origin + wa.pathname).toBe('https://wa.me/79636564312');
    expect(wa.searchParams.get('text')).toContain('iPhone 13');
    expect(wa.searchParams.get('text')).toContain('Screen');
    expect(await telegram.getAttribute('href')).toMatch(/^https:\/\/t\.me\/\+79636564312\?text=/);
    expect(await whatsapp.getAttribute('target')).toBe('_blank');
    await expect(call).toHaveAttribute('href', 'tel:+79636564312');

    const before = api.length;
    const popup = page.waitForEvent('popup');
    await page.route('https://wa.me/**', (route) => route.fulfill({ body: 'chat' }));
    await whatsapp.click();
    await (await popup).close();
    expect(api.slice(before)).toEqual([]);
  });

  test('Esc closes only the dialog: the model and the tick stay', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await pickIphone(page);
    const screen = page.getByRole('button', { name: SYMPTOM.screen });
    await screen.click();
    await openButton(page).click();
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await expect(openButton(page)).toBeFocused();
    await expect(screen).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
  });

  test('"Leave a request" goes to the form with the model', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await pickIphone(page);
    await openButton(page).click();
    await sheet(page)
      .getByRole('link', { name: new RegExp(texts.book) })
      .click();
    await expect(sheet(page)).toBeHidden();
    const form = page.locator('#book');
    await expect(form).toBeInViewport();
    await expect(form).toContainText('iPhone 13');
    await expect(form.getByLabel(site.form.name)).toBeFocused();
  });

  test('every row of the dialog is on screen and at least 44 px high', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await pickIphone(page);
    await openButton(page).click();
    const rows = sheet(page).locator('.sheet__row');
    await expect(rows).toHaveCount(4);
    for (const row of await rows.all()) {
      await expect(row).toBeInViewport();
      expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await sheet(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await page.screenshot({ path: `test-results/contact-sheet-${page.viewportSize()?.width}.png` });
  });

  test('the dialog goes out smoothly after Esc and the focus returns to the button', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'the closing transition needs @starting-style and allow-discrete');
    await stubSite(page);
    await page.goto('./');
    await pickIphone(page);
    await openButton(page).click();
    const dialog = page.locator('dialog.sheet');
    await expect(dialog).toBeVisible();
    // The opening has finished: the dialog stands in its place.
    await expect
      .poll(() => dialog.evaluate((node) => getComputedStyle(node).translate))
      .toMatch(/^(none|0px)/);
    await page.keyboard.press('Escape');
    // Closed for the browser at once, on screen for the time of the transition.
    const shownFor = await dialog.evaluate(async (node) => {
      const start = performance.now();
      while (getComputedStyle(node).display !== 'none' && performance.now() - start < 1000) {
        await new Promise((next) => requestAnimationFrame(next));
      }
      return performance.now() - start;
    });
    expect(shownFor).toBeGreaterThanOrEqual(150);
    expect(shownFor).toBeLessThan(600);
    await expect(openButton(page)).toBeFocused();
  });

  test('with reduced motion the dialog only fades, for no longer than 150 ms', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stubSite(page);
    await page.goto('./');
    await pickIphone(page);
    await openButton(page).click();
    const dialog = page.locator('dialog.sheet');
    await expect(dialog).toBeVisible();
    const style = await dialog.evaluate((node) => {
      const css = getComputedStyle(node);
      const seconds = css.transitionDuration.split(',').map((part) => parseFloat(part));
      return { translate: css.translate, longest: Math.max(...seconds) };
    });
    expect(style.translate).toBe('none');
    expect(style.longest).toBeGreaterThan(0);
    expect(style.longest).toBeLessThanOrEqual(0.15);
  });
});
