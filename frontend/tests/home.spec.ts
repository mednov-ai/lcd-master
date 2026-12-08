import { expect, test } from '@playwright/test';
import { fromRub, rub, site, stubSite } from './home-stubs';

// Russian queries are written as escapes: code files carry no Cyrillic (AGENTS.md).
const IPHONE_13_PRO_RU = '\u0430\u0439\u0444\u043e\u043d 13 \u043f\u0440\u043e';
const SAMSUNG_A55_RU = '\u0441\u0430\u043c\u0441\u0443\u043d\u0433 \u043055';

const search = (page: import('@playwright/test').Page) =>
  page.getByRole('combobox', { name: site.search.label });
const service = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('checkbox', { name: new RegExp(`^${name},`) });

test.describe('price finder', () => {
  test('a popular model opens its prices with one tap, shows the repair times and goes into the address', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./');
    const popular = page.locator('.quick').first().getByRole('button');
    await expect(popular).toHaveText([site.quick.howtoButton, 'Galaxy A55', 'iPhone 13']);
    await page.getByRole('button', { name: 'iPhone 13', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
    // Repair times typed in hours show as "1 h 30 min" and "30 min" (in Russian).
    await expect(service(page, 'Screen')).toContainText('1 \u0447 30 \u043c\u0438\u043d');
    await expect(service(page, 'Battery')).toContainText('30 \u043c\u0438\u043d');
    await expect(page).toHaveURL(/[?&]model=apple-iphone-13$/);
  });

  test('brand then model: two taps', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await page.getByRole('button', { name: 'Xiaomi' }).click();
    await page.getByRole('group').getByRole('button', { name: 'Redmi Note 13' }).click();
    await expect(page.getByRole('heading', { name: 'Redmi Note 13' })).toBeVisible();
  });

  test('a shared link opens the prices of its model', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=samsung-galaxy-a55');
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeVisible();
    await expect(search(page)).toHaveValue('Galaxy A55');
  });

  test('Russian words and a Russian letter in the model code', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await search(page).fill(IPHONE_13_PRO_RU);
    await expect(page.getByRole('option').first()).toContainText('iPhone 13 Pro');
    await search(page).fill(SAMSUNG_A55_RU);
    await expect(page.getByRole('option', { name: /Galaxy A55/ })).toBeVisible();
    await search(page).press('Enter');
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeVisible();
  });

  test('keyboard: arrows move, Enter picks', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await search(page).fill('iphone 13');
    await search(page).press('ArrowDown');
    await expect(page.getByRole('option', { selected: true })).toContainText('iPhone 13 Pro');
    await search(page).press('Enter');
    await expect(page.getByRole('heading', { name: 'iPhone 13 Pro', exact: true })).toBeVisible();
  });

  test('nothing found offers to call or book', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await search(page).fill('nokia 3310');
    await expect(page.getByText(site.search.notFound)).toBeVisible();
    const none = page.locator('.search__none');
    await expect(none.getByRole('link', { name: site.search.call })).toHaveAttribute('href', /^tel:\+7/);
    await expect(none.getByRole('link', { name: site.search.book })).toHaveAttribute('href', '#book');
  });

  test('the total adds the ticked services; "price on request" is not counted', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await service(page, 'Screen').click();
    await service(page, 'Battery').click();
    await expect(page.locator('.total b')).toHaveText(rub(4500));
    await expect(service(page, 'Back glass')).toContainText(site.panel.onRequest);
    await service(page, 'Back glass').click();
    await expect(page.locator('.total b')).toHaveText(rub(4500));
    await expect(page.locator('.total span')).toHaveText(site.panel.services.few.replace('{n}', '3'));
  });

  test('a "from" price and a total with it read "from"', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=samsung-galaxy-a55');
    await expect(service(page, 'Battery')).toContainText(fromRub(1500));
    await service(page, 'Screen').click();
    await expect(page.locator('.total b')).toHaveText(rub(3000));
    await service(page, 'Battery').click();
    await expect(page.locator('.total b')).toHaveText(fromRub(4500));
  });

  test('slow prices show the logo animation instead of a spinner', async ({ page }) => {
    await stubSite(page, { pricesDelay: 1500 });
    await page.goto('./?model=apple-iphone-13');
    await expect(page.getByRole('status').filter({ hasText: site.panel.loading })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
    await expect(page.getByText(site.panel.loading)).toHaveCount(0);
  });

  test('picking another model does not make the page below jump while its prices load', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
    const below = () =>
      page.locator('.warranty').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
    const before = await below();

    stubs.pricesDelay = 700;
    await page
      .locator('.quick button, .picks button, button')
      .filter({ hasText: 'Galaxy A55' })
      .first()
      .click();
    // Waiting with nothing to show yet, then with the logo animation: the panel keeps its height.
    await page.waitForTimeout(150);
    expect(await below()).toBe(before);
    await expect(page.getByRole('status').filter({ hasText: site.panel.loading })).toBeVisible();
    expect(await below()).toBe(before);
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeVisible();
    expect(await below()).toBe(before);
  });

  for (const reduced of [false, true]) {
    test(`when the new prices come, the page below ${reduced ? 'moves at once with reduced motion' : 'slides, not snaps'}`, async ({
      page,
    }) => {
      if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
      const stubs = await stubSite(page);
      await page.goto('./?model=apple-iphone-13');
      // A ticked service adds the total line; the next model starts with none, so the panel gets lower.
      await service(page, 'Screen').click();
      await expect(page.locator('.total')).toBeVisible();
      const top = () =>
        page
          .locator('.warranty')
          .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
      const start = await top();

      stubs.pricesDelay = 200;
      await page.locator('button').filter({ hasText: 'Galaxy A55' }).first().click();
      await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeVisible();
      const seen = new Set<number>();
      for (let i = 0; i < 12; i++) {
        seen.add(await top());
        await page.waitForTimeout(40);
      }
      const end = await top();
      test.skip(Math.abs(end - start) < 2, 'this layout keeps the panel height');
      if (reduced) expect(seen.size).toBeLessThanOrEqual(2);
      else expect(seen.size).toBeGreaterThan(2);
      await expect(page.locator('.panel')).not.toHaveAttribute('style', /height/);
    });
  }

  test('"I don\'t know my model" opens the hint', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await page.getByRole('button', { name: site.quick.howtoButton }).click();
    await expect(page.getByText(site.quick.iphone)).toBeVisible();
    await expect(page.getByText(site.quick.android)).toBeVisible();
  });

  test('Esc: first closes the suggestions, then cancels the model; not inside the form', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
    await search(page).fill('galaxy');
    await expect(page.getByRole('listbox')).toBeVisible();
    await search(page).press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();

    await page.getByLabel(site.form.name).press('Escape');
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();

    // Focus reopens the suggestions for the typed text: one Esc closes them, the next cancels the model.
    await search(page).press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeVisible();
    await search(page).press('Escape');
    await expect(page.getByText(site.panel.emptyTitle)).toBeVisible();
    await expect(search(page)).toHaveValue('');
    await expect(page).not.toHaveURL(/model=/);
  });
});

test.describe('phone screen', () => {
  test('no sideways scroll, big targets, call and book pinned at the bottom', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) > 400, 'phone layout');
    await stubSite(page);
    await page.goto('./');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    const size = await search(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
    for (const pill of await page.locator('.pill').all()) {
      expect((await pill.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      // The row scrolls sideways: a pill is never squeezed below its own text.
      expect(await pill.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    }
    const dock = page.getByRole('group', { name: site.dock.label });
    await expect(dock.getByRole('link', { name: site.search.call })).toBeInViewport();
    await expect(dock.getByRole('link', { name: site.bookDiscount })).toBeInViewport();

    await page.getByRole('button', { name: 'Galaxy A55' }).click();
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});
