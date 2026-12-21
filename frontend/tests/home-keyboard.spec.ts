import { expect, test, type Page } from '@playwright/test';
import { tabKey } from './focus-helpers';
import { site, stubSite } from './home-stubs';

/** Keyboard in the price search (specs/price-finder): the focus follows the pick, a link skips the header. */
const search = (page: Page) => page.getByRole('combobox', { name: site.search.label });

test.describe('keyboard in the price search', () => {
  test('after Enter in the search the focus is on the model, the next Tab is "Other model"', async ({
    page,
    browserName,
  }) => {
    await stubSite(page);
    await page.goto('./');
    await search(page).fill('iphone 13');
    await expect(page.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('Enter');
    const title = page.getByRole('heading', { name: 'iPhone 13', level: 2 });
    await expect(title).toBeFocused();
    // The prices are scrolled to, as after any pick.
    await expect(title).toBeInViewport();
    await page.keyboard.press(tabKey(browserName));
    await expect(page.getByRole('button', { name: site.panel.change })).toBeFocused();
  });

  test('a pick by a "most repaired" button keeps the focus on the button', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const button = page.locator('.quick').first().getByRole('button', { name: 'iPhone 13' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.prices')).toHaveAttribute('data-open', 'true');
    await expect(button).toBeFocused();
  });

  test('the first Tab shows "To the model search", Enter puts the focus into the search', async ({
    page,
    browserName,
  }) => {
    await stubSite(page);
    await page.goto('./');
    const link = page.getByRole('link', { name: site.skipToSearch });
    const header = page.locator('.site-hd');
    const before = await header.boundingBox();
    await expect(link).not.toBeInViewport();
    await page.keyboard.press(tabKey(browserName));
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    // The link lies over the header and moves nothing.
    expect(await header.boundingBox()).toEqual(before);
    await page.keyboard.press('Enter');
    await expect(search(page)).toBeFocused();
  });
});
