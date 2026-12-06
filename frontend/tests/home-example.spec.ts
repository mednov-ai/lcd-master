import { expect, test, type Page } from '@playwright/test';
import { fixRandom, site, stubSite } from './home-stubs';

const search = (page: Page) => page.getByRole('combobox', { name: site.search.label });
const eyebrow = (page: Page) => page.locator('.panel__eyebrow');

test.describe('example prices when the page opens', () => {
  test('a random "most repaired" model fills the panel without a choice and without motion', async ({
    page,
  }) => {
    await fixRandom(page, 0);
    await stubSite(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeVisible();
    await expect(eyebrow(page)).toHaveText(site.panel.exampleLabel);
    await expect(search(page)).toHaveValue('');
    await expect(page).not.toHaveURL(/model=/);
    await expect(page.locator('#book')).not.toContainText('Galaxy A55');
    const animation = await page
      .locator('.svc')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe('none');

    await fixRandom(page, 0.99);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'iPhone 13', exact: true })).toBeVisible();
  });

  test('a picked model replaces the example', async ({ page }) => {
    await fixRandom(page, 0);
    await stubSite(page);
    await page.goto('./');
    await expect(eyebrow(page)).toBeVisible();
    await page.getByRole('button', { name: 'iPhone 13', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'iPhone 13', exact: true })).toBeVisible();
    await expect(eyebrow(page)).toHaveText(site.panel.pricesLabel);
  });

  test('the first pick after the example does not shake the page: the panel keeps its height', async ({
    page,
  }) => {
    await fixRandom(page, 0);
    await stubSite(page);
    await page.goto('./');
    await expect(eyebrow(page)).toHaveText(site.panel.exampleLabel);
    const panel = page.locator('.panel');
    const height = () => panel.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const before = await height();
    // The same number of services (the stubs give every model three), so nothing below may move.
    await page.getByRole('button', { name: 'iPhone 13', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'iPhone 13', exact: true })).toBeVisible();
    const seen = new Set<number>();
    for (let i = 0; i < 10; i++) {
      seen.add(await height());
      await page.waitForTimeout(40);
    }
    expect([...seen]).toEqual([before]);
  });

  test('a ticked service makes the example the choice; Esc then leaves the empty panel', async ({ page }) => {
    await fixRandom(page, 0);
    await stubSite(page);
    await page.goto('./');
    await page.getByRole('checkbox', { name: /^Screen,/ }).click();
    await expect(page).toHaveURL(/[?&]model=samsung-galaxy-a55$/);
    await expect(search(page)).toHaveValue('Galaxy A55');
    await expect(eyebrow(page)).toHaveText(site.panel.pricesLabel);
    await expect(page.getByRole('checkbox', { name: /^Screen,/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#book')).toContainText('Galaxy A55');

    await page.locator('body').press('Escape');
    await expect(page.getByText(site.panel.emptyTitle)).toBeVisible();
  });

  test('a shared link shows its own model, not an example', async ({ page }) => {
    await fixRandom(page, 0);
    await stubSite(page);
    await page.goto('./?model=xiaomi-redmi-note-13');
    await expect(page.getByRole('heading', { name: 'Redmi Note 13' })).toBeVisible();
    await expect(eyebrow(page)).toHaveText(site.panel.pricesLabel);
  });

  test('no favorites or failed prices: the empty panel, no error', async ({ page }) => {
    await stubSite(page, { favorites: [] });
    await page.goto('./');
    await expect(page.getByText(site.panel.emptyTitle)).toBeVisible();

    const other = await page.context().newPage();
    await stubSite(other, { pricesFail: true });
    await other.goto('./');
    await expect(other.getByText(site.panel.emptyTitle)).toBeVisible();
    await expect(other.getByRole('alert')).toHaveCount(0);
    await other.close();
  });
});
