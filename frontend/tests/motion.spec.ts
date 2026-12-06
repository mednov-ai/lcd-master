import { expect, test, type Locator, type Page } from '@playwright/test';
import { site, stubSite } from './home-stubs';

/** specs/brand-style, motion level "lots": the main button shimmers by itself, the rest answers the visitor. */

const shift = (el: Locator) =>
  el.evaluate((node) => new DOMMatrix(getComputedStyle(node, '::after').transform).m41);
const animation = (el: Locator) => el.evaluate((node) => getComputedStyle(node, '::after').animationName);

async function open(page: Page) {
  await stubSite(page);
  await page.goto('./?model=apple-iphone-13');
}

/** "Book" that shimmers on this screen: in the price panel on a desktop, in the dock on a phone. */
const mainBook = (page: Page, desktop: boolean) =>
  page.locator(desktop ? '.panel__act a[href="#book"]' : '.dock a[href="#book"]');

test.describe('motion', () => {
  test('the main "Book" shimmers by itself, other buttons stay still', async ({ page, viewport }) => {
    const desktop = (viewport?.width ?? 0) >= 800;
    await open(page);
    const book = mainBook(page, desktop);
    await expect(book).not.toHaveAttribute('data-rest');
    // A pass every few seconds, without hover or a tick.
    await expect.poll(() => shift(book), { timeout: 4000, intervals: [50] }).toBeGreaterThan(0);

    const call = page.locator('.panel__act a[href^="tel:"]');
    expect(await animation(call)).toBe('none');
    expect(await animation(page.locator('.site-hd__book'))).toBe('none');
  });

  test('only one "Book" shimmers, and none off screen', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 800, 'on a phone the dock is always on screen');
    await open(page);
    const panel = mainBook(page, true);
    await expect(panel).not.toHaveAttribute('data-rest');
    await expect(page.locator('.dock a[href="#book"]')).toHaveAttribute('data-rest', '');

    await page.locator('.site-ft').scrollIntoViewIfNeeded();
    await expect(panel).toHaveAttribute('data-rest', '');
    expect(await animation(panel)).toBe('none');
  });

  test('a disabled send button does not shimmer', async ({ page }) => {
    await open(page);
    const send = page.locator('#book').getByRole('button', { name: site.form.send });
    await send.evaluate((el) => el.setAttribute('disabled', ''));
    expect(await send.evaluate((el) => getComputedStyle(el, '::after').display)).toBe('none');
  });

  test('a brand rises under the pointer', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 800, 'hover is a desktop thing');
    await open(page);
    const brand = page.locator('.pill').filter({ hasText: 'Samsung' });
    await brand.hover();
    await expect
      .poll(() => brand.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42))
      .toBeLessThan(0);
    // The fill of the picked colour sweeps in under the text.
    await expect
      .poll(() => brand.evaluate((el) => new DOMMatrix(getComputedStyle(el, '::before').transform).m41))
      .toBeGreaterThan(-5);
  });

  test('a menu link turns into a button under the pointer and the current section is marked', async ({
    page,
    viewport,
  }) => {
    test.skip((viewport?.width ?? 0) < 800, 'the menu is hidden on a phone');
    await open(page);
    const nav = page.locator('.site-hd__nav');
    const bar = nav.locator('.site-hd__plate');
    const barX = () => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    const linkX = (name: string) =>
      nav.getByRole('link', { name }).evaluate((el) => (el as HTMLElement).offsetLeft);

    const addresses = nav.getByRole('link', { name: site.nav.addresses });
    await addresses.hover();
    await expect.poll(barX).toBeCloseTo(await linkX(site.nav.addresses), 0);
    await expect(bar).toHaveAttribute('data-mode', 'hover');
    await expect(addresses).toHaveCSS('color', 'rgb(255, 255, 255)');

    await page.mouse.move(700, 700);
    await page.locator('#reviews').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(nav.getByRole('link', { name: site.nav.reviews })).toHaveAttribute(
      'aria-current',
      'location',
    );
    await expect.poll(barX).toBeCloseTo(await linkX(site.nav.reviews), 0);
    await expect(bar).toHaveAttribute('data-mode', 'rest');
    await expect(page.locator('.site-hd')).toHaveClass(/is-scrolled/);
  });

  test('blocks do not move in on scroll', async ({ page }) => {
    await open(page);
    await page.locator('#reviews').scrollIntoViewIfNeeded();
    const moving = await page.evaluate(
      () =>
        [...document.querySelectorAll('#reviews, #reviews > *, #where, .book, .warranty, .arcs')].filter(
          (el) => getComputedStyle(el).animationName !== 'none',
        ).length,
    );
    expect(moving).toBe(0);
  });

  test('with reduced motion nothing shimmers', async ({ page, viewport }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const book = mainBook(page, (viewport?.width ?? 0) >= 800);
    const before = await shift(book);
    await page.waitForTimeout(2500);
    expect(await shift(book)).toBe(before);
    expect(await book.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
  });

  test('the backdrop: grey page, white sheets, still ring arcs only where the margins fit them', async ({
    page,
    viewport,
  }) => {
    await open(page);
    const desktop = (viewport?.width ?? 0) >= 800;
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain('gradient');
    await expect(page.locator('.where')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    const arcs = page.locator('.arcs');
    await expect(arcs).toHaveCount(2);
    if (!desktop) {
      await expect(arcs.first()).toBeHidden();
      return;
    }
    await expect(arcs.first()).toBeVisible();
    // The arc keeps its place against the sheets while the page scrolls: no parallax.
    const gap = () =>
      page.evaluate(() => {
        const arc = document.querySelector('.arcs')!.getBoundingClientRect();
        const sheet = document.querySelector('.hero__grid')!.getBoundingClientRect();
        return Math.round(arc.top - sheet.top);
      });
    const before = await gap();
    await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }));
    await page.waitForTimeout(200);
    expect(await gap()).toBe(before);
  });
});
