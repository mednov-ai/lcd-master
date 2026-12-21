import { expect, test, type Locator, type Page } from '@playwright/test';
import { SETTLE_MS } from '../src/site/reveal';
import { site, stubSite } from './home-stubs';

/** specs/brand-style, motion level "lots": the main button shimmers by itself, the rest answers the visitor. */

const shift = (el: Locator) =>
  el.evaluate((node) => new DOMMatrix(getComputedStyle(node, '::after').transform).m41);
const animation = (el: Locator) => el.evaluate((node) => getComputedStyle(node, '::after').animationName);
/** The sway of the button itself (not its reflection). */
const sway = (el: Locator) => el.evaluate((node) => getComputedStyle(node).animationName);
/** Past the first moments of the page, when blocks on screen open at once (the browser restoring the scroll). */
const settled = (page: Page) => page.waitForFunction((ms) => performance.now() > ms, SETTLE_MS);
/** Top and height of a block in the page: the curtain must not change them. */
const place = (el: Locator) =>
  el.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [Math.round(box.top + window.scrollY), Math.round(box.height)];
  });

async function open(page: Page) {
  await stubSite(page);
  await page.goto('./?model=apple-iphone-13');
}

/**
 * "Book" that shimmers on this screen: in the price panel on a desktop (scrolled to it: the prices are
 * under the first screen), in the dock on a phone.
 */
async function mainBook(page: Page, desktop: boolean): Promise<Locator> {
  const book = page.locator(desktop ? '.panel__act a[href="#book"]' : '.dock a[href="#book"]');
  if (desktop) await book.scrollIntoViewIfNeeded();
  return book;
}

test.describe('motion', () => {
  test('the main "Book" shimmers by itself, other buttons stay still', async ({ page, viewport }) => {
    const desktop = (viewport?.width ?? 0) >= 800;
    await open(page);
    const book = await mainBook(page, desktop);
    await expect(book).not.toHaveAttribute('data-rest');
    // A pass every few seconds, without hover or a tick.
    await expect.poll(() => shift(book), { timeout: 4000, intervals: [50] }).toBeGreaterThan(0);

    const call = page.locator('.panel__act a[href^="tel:"]');
    expect(await animation(call)).toBe('none');
    expect(await animation(page.locator('.site-hd__book'))).toBe('none');
    // With the pass the button sways asking to be pressed; the header one and "Call" stand.
    expect(await sway(book)).toContain('btn-sway');
    expect(await sway(call)).toBe('none');
    expect(await sway(page.locator('.site-hd__book'))).toBe('none');
  });

  test('the main "Book" stands straight under the pointer', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 800, 'hover is a desktop thing');
    await open(page);
    const book = await mainBook(page, true);
    await expect(book).not.toHaveAttribute('data-rest');
    expect(await sway(book)).toContain('btn-sway');
    // The page still scrolls smoothly to the prices after opening: hover again until the pointer stays on it.
    await expect
      .poll(async () => {
        await book.hover();
        return sway(book);
      })
      .toBe('none');
  });

  test('only one "Book" shimmers, and none off screen', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 800, 'on a phone the dock is always on screen');
    await open(page);
    const panel = await mainBook(page, true);
    await expect(panel).not.toHaveAttribute('data-rest');
    await expect(page.locator('.dock a[href="#book"]')).toHaveAttribute('data-rest', '');

    await page.locator('.site-ft').scrollIntoViewIfNeeded();
    await expect(panel).toHaveAttribute('data-rest', '');
    expect(await animation(panel)).toBe('none');
    expect(await sway(panel)).toBe('none');
  });

  test('a disabled send button does not shimmer', async ({ page }) => {
    await open(page);
    const send = page.locator('#book').getByRole('button', { name: site.form.send });
    await send.evaluate((el) => el.setAttribute('disabled', ''));
    expect(await send.evaluate((el) => getComputedStyle(el, '::after').display)).toBe('none');
  });

  test('a popular model and a brand rise under the pointer', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 800, 'hover is a desktop thing');
    await open(page);
    const rise = (el: Locator) => el.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42);
    const model = page.locator('.quick .pill').filter({ hasText: 'Galaxy A55' });
    await model.hover();
    await expect.poll(() => rise(model)).toBeLessThan(0);
    // The fill of the picked colour sweeps in under the text.
    await expect
      .poll(() => model.evaluate((el) => new DOMMatrix(getComputedStyle(el, '::before').transform).m41))
      .toBeGreaterThan(-5);
    const brand = page.locator('.brands__b').filter({ hasText: 'Samsung' });
    await brand.hover();
    await expect.poll(() => rise(brand)).toBeLessThan(0);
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

  test('a block below the first screen opens with a slanted curtain once, in its place', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const visit = page.locator('#visit');
    await expect(visit).toHaveAttribute('data-reveal', 'armed');
    const before = await place(visit);
    await settled(page);
    await visit.scrollIntoViewIfNeeded();
    await expect(visit).toHaveAttribute('data-reveal', 'opening');
    await expect(visit).not.toHaveAttribute('data-reveal');
    expect(await visit.evaluate((el) => getComputedStyle(el).clipPath)).toBe('none');
    expect(await place(visit)).toEqual(before);
    // Up and down again: it stays open.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await visit.scrollIntoViewIfNeeded();
    await expect(visit).not.toHaveAttribute('data-reveal');
  });

  test('blocks the page is put back to right after loading stand open without a curtain', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./');
    // What the browser does on a reload or "Back": puts the page back right after it loads.
    // (Real restoring depends on the browser's timing, so the test does it itself.)
    await page
      .locator('#where')
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    const shut = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-reveal]')]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return box.top < window.innerHeight && box.bottom > 0;
        })
        .map((el) => el.id || el.className),
    );
    expect(shut).toEqual([]);
  });

  test('"Book" in the header (the bottom bar on a phone) leads to an open form in the same place', async ({
    page,
    viewport,
  }) => {
    await stubSite(page);
    await page.goto('./');
    const end = page.locator('#contacts');
    const before = await place(end);
    await settled(page);
    const desktop = (viewport?.width ?? 0) >= 800;
    await page.locator(desktop ? '.site-hd__book' : '.dock a[href="#book"]').click();
    await expect(end).not.toHaveAttribute('data-reveal');
    expect(await place(end)).toEqual(before);
    await expect(page.locator('#book').getByRole('button', { name: site.form.send })).toBeInViewport();
  });

  test('with reduced motion blocks have no curtain and the main button does not sway', async ({
    page,
    viewport,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    expect(await page.locator('[data-reveal]').count()).toBe(0);
    const book = await mainBook(page, (viewport?.width ?? 0) >= 800);
    expect(await sway(book)).toBe('none');
  });

  test('with reduced motion nothing shimmers', async ({ page, viewport }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const book = await mainBook(page, (viewport?.width ?? 0) >= 800);
    const before = await shift(book);
    await page.waitForTimeout(2500);
    expect(await shift(book)).toBe(before);
    expect(await book.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
  });

  test('the background: a flat page, a steel points block and a burgundy ending that stand still', async ({
    page,
  }) => {
    await open(page);
    const body = await page.evaluate(() => getComputedStyle(document.body));
    expect(body.backgroundImage).toBe('none');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(244, 246, 249)');
    await expect(page.locator('#visit')).toHaveCSS('background-color', 'rgb(32, 45, 62)');
    await expect(page.locator('#contacts')).toHaveCSS('background-color', 'rgb(112, 28, 31)');
    await expect(page.locator('.end__arc')).toHaveCount(1);
    // The photo keeps its place in the first screen while the page scrolls: no parallax.
    const gap = () =>
      page.evaluate(() => {
        const photo = document.querySelector('.top__photo')!.getBoundingClientRect();
        const top = document.querySelector('.top')!.getBoundingClientRect();
        return Math.round(photo.top - top.top);
      });
    const before = await gap();
    await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(200);
    expect(await gap()).toBe(before);
  });

  test('with reduced motion the prices open and the reminder appears at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const transition = (selector: string) =>
      page.locator(selector).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(await transition('.prices__body')).toBe('0s');
    expect(await transition('.nudge')).toBe('0s');
    expect(
      await page
        .locator('.svc')
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
    ).toBe('none');
  });

  test('reviews drift from right to left by themselves when they do not all fit', async ({
    page,
    viewport,
  }) => {
    await open(page);
    const track = page.locator('.rv-track');
    await track.scrollIntoViewIfNeeded();
    const shift = () => track.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    if ((viewport?.width ?? 0) >= 800) {
      // Two stub reviews fit on a desktop: the strip stands still and is not doubled.
      await page.waitForTimeout(600);
      expect(await shift()).toBe(0);
      await expect(page.locator('.rv--copy')).toHaveCount(0);
      return;
    }
    await page.mouse.move(1, 1);
    await expect.poll(shift, { timeout: 3000 }).toBeLessThan(-5);
    // The second set only lets the strip go round: hidden from screen readers and the keyboard.
    const copies = page.locator('.rv--copy');
    await expect(copies).toHaveCount(2);
    await expect(copies.first()).toHaveAttribute('aria-hidden', 'true');
    await expect(copies.first()).toHaveAttribute('inert', '');
  });

  test('with reduced motion the reviews stand still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const track = page.locator('.rv-track');
    await track.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expect(await track.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
    await expect(page.locator('.rv--copy')).toHaveCount(0);
  });

  test('a filled button gives under the press and comes back, its neighbours stay put', async ({
    page,
    viewport,
  }) => {
    const desktop = (viewport?.width ?? 0) >= 800;
    await open(page);
    const book = await mainBook(page, desktop);
    const call = page.locator(desktop ? '.panel__act a[href^="tel:"]' : '.dock a[href^="tel:"]');
    const scale = () => book.evaluate((node) => getComputedStyle(node).scale);
    // Place in the page, not on screen: the page may still be settling after the scroll to the panel.
    const spot = () =>
      call.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return [box.left + window.scrollX, box.top + window.scrollY, box.width, box.height].map(Math.round);
      });
    // The panel has finished opening: its rows no longer come up.
    await expect
      .poll(async () => {
        const first = await spot();
        await page.waitForTimeout(150);
        return String(first) === String(await spot());
      })
      .toBe(true);
    const before = await spot();
    const box = await book.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await expect.poll(scale).toBe('0.97');
    expect(await spot()).toEqual(before);
    // Away from the button before the release: the press is felt, the link is not followed.
    await page.mouse.move(2, 2);
    await page.mouse.up();
    await expect.poll(scale).toBe('none');
  });

  test('with reduced motion a pressed button does not change its size', async ({ page, viewport }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const desktop = (viewport?.width ?? 0) >= 800;
    await open(page);
    const book = await mainBook(page, desktop);
    const box = await book.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(await book.evaluate((node) => getComputedStyle(node).scale)).toBe('none');
    await page.mouse.move(2, 2);
    await page.mouse.up();
  });

  test('search suggestions appear on the curve with a fast start', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await page.getByRole('combobox').first().fill('iph');
    const list = page.locator('.search__list');
    await expect(list).toBeVisible();
    const curves = await list.evaluate((node) => [
      getComputedStyle(node).animationTimingFunction,
      getComputedStyle(node.querySelector('li')!).animationTimingFunction,
    ]);
    // --ease-out of motion.css.
    expect(curves).toEqual(['cubic-bezier(0.23, 1, 0.32, 1)', 'cubic-bezier(0.23, 1, 0.32, 1)']);
  });
});
