import { expect, test, type Locator, type Page } from '@playwright/test';
import { site, stubSite } from './home-stubs';

/** A price right after the pick on a phone, brand models on view, a steady first screen (phone-prices-first). */
const dock = (page: Page) => page.locator('.dock');
const brand = (page: Page, name: string) => page.locator('.brands__row').getByRole('button', { name });

async function box(target: Locator) {
  const found = await target.boundingBox();
  if (!found) throw new Error('the element is not on the page');
  return found;
}

/** The whole element stands between the header and the bottom bar. */
async function expectAboveDock(page: Page, target: Locator) {
  await expect
    .poll(async () => {
      // Not drawn yet (the page is still loading) is "not yet", not an error.
      const el = await target.boundingBox();
      const bar = await dock(page).boundingBox();
      return el !== null && bar !== null && el.y >= 0 && el.y + el.height <= bar.y;
    })
    .toBe(true);
}

test.describe('prices on a phone', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 640, 'phone only');

  test('the first price is on view right after the pick', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    // iPhone 11 has three symptoms and twenty services: the longest way to the first price.
    await brand(page, 'Apple').click();
    await page.locator('.models').getByRole('button', { name: 'iPhone 11' }).click();
    await expect(page.locator('.prices')).toHaveAttribute('data-open', 'true');
    await expectAboveDock(page, page.locator('.svc').first());
  });

  test('"What happened?" is one scrolling line before the prices, asking the master comes after', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    const symptoms = await box(page.locator('.symptoms'));
    const firstRow = await box(page.locator('.svc').first());
    const total = await box(page.locator('.panel__main'));
    const ask = await box(page.locator('.ask-master'));
    expect(symptoms.y + symptoms.height).toBeLessThanOrEqual(firstRow.y);
    expect(ask.y).toBeGreaterThanOrEqual(total.y + total.height);
    for (const button of await page.locator('.symptoms__list button').all()) {
      expect((await box(button)).height).toBeGreaterThanOrEqual(44);
    }
    const tops = await page
      .locator('.symptoms__list button')
      .evaluateAll((buttons) => buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test('the keyboard walks the panel in the order of the screen', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    const order = await page.locator('.panel').evaluate((panel) => {
      const stops = [...panel.querySelectorAll<HTMLElement>('button, a[href], summary')];
      // Rows under a closed "All repairs" keep a box but are not on the screen.
      const shown = stops.filter((el) => el.checkVisibility({ contentVisibilityAuto: true }));
      return shown.map((el) => Math.round(el.getBoundingClientRect().top));
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test('a brand shows its first models above the bottom bar', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await brand(page, 'Apple').click();
    const models = page.getByRole('group', { name: site.quick.models.replace('{brand}', 'Apple') });
    await expectAboveDock(page, models.getByRole('button').first());
  });

  test('a short phone has "most repaired" whole above the bottom bar', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await stubSite(page);
    await page.goto('./');
    await expectAboveDock(page, page.locator('.quick').first());
  });
});

test.describe('brands on a wide screen', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) <= 640, 'wide screen only');

  /** Place on the page, whatever the scroll: the page may scroll a little to show the models. */
  const pageTop = (target: Locator) =>
    target.evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));

  test('opening a brand moves neither the search nor the brand button', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const field = page.locator('.top .search__field');
    const apple = brand(page, 'Apple');
    await expect(apple).toBeVisible();
    const before = [await pageTop(field), await pageTop(apple)];
    await apple.click();
    const first = page.locator('.models button').first();
    await expect(first).toBeInViewport({ ratio: 1 });
    // Within a pixel: WebKit rounds a fractional scroll position the other way.
    const after = [await pageTop(field), await pageTop(apple)];
    expect(Math.abs(after[0] - before[0])).toBeLessThanOrEqual(1);
    expect(Math.abs(after[1] - before[1])).toBeLessThanOrEqual(1);
    // The brand stays on the screen: the page scrolls no further than the list needs.
    await expect(apple).toBeInViewport({ ratio: 1 });
  });
});
