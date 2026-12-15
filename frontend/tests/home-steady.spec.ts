import { expect, test } from '@playwright/test';
import { stubSite } from './home-stubs';

/** Long enough for the first paint to come before the data. */
const DATA_DELAY_MS = 800;

test.describe('steady first screen', () => {
  test('the title and the search field do not move when the catalog and the reviews arrive', async ({
    page,
  }) => {
    await stubSite(page);
    // Registered after the stubs: Playwright tries the last route first.
    for (const path of ['**/api/v1/catalog', '**/api/v1/reviews']) {
      await page.route(path, async (route) => {
        await new Promise((done) => setTimeout(done, DATA_DELAY_MS));
        await route.fallback();
      });
    }
    await page.goto('./');
    const title = page.locator('.top__title');
    const field = page.locator('.top .search__field');
    await expect(field).toBeVisible();
    const before = [await title.boundingBox(), await field.boundingBox()];
    await expect(page.locator('.quick .pill').first()).toBeVisible();
    await expect(page.locator('.top__rating')).toBeVisible();
    const after = [await title.boundingBox(), await field.boundingBox()];
    expect(after.map((box) => box?.y)).toEqual(before.map((box) => box?.y));
  });

  test('the page under the header does not jump when the scroll starts', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const top = () =>
      page.locator('.top').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    const before = await top();
    await page.evaluate(() => window.scrollTo({ top: 40, behavior: 'instant' }));
    await expect(page.locator('.site-hd')).toHaveClass(/is-scrolled/);
    await page.waitForTimeout(400);
    expect(await top()).toBe(before);
  });
});
