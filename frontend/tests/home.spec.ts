import { expect, test } from '@playwright/test';
import { fromRub, rub, site, stubSite } from './home-stubs';

// Russian queries are written as escapes: code files carry no Cyrillic (AGENTS.md).
const IPHONE_13_PRO_RU = '\u0430\u0439\u0444\u043e\u043d 13 \u043f\u0440\u043e';
const SAMSUNG_A55_RU = '\u0441\u0430\u043c\u0441\u0443\u043d\u0433 \u043055';
const S_RU = '\u0441';
const SA_RU = '\u0441\u0430';
const XIAOMI_REDMI_START_RU = '\u0441\u044f\u043e\u043c \u0440\u0435\u0434';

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
    await expect(page.locator('.svc')).toHaveCount(0);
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

  test('Russian beginnings of words, suggestions from the second character', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await search(page).fill(S_RU);
    await expect(page.getByRole('option')).toHaveCount(0);
    await expect(page.getByText(site.search.notFound)).toHaveCount(0);
    await search(page).fill(SA_RU);
    await expect(page.getByRole('option', { name: /Galaxy A55/ })).toBeVisible();
    await search(page).fill(XIAOMI_REDMI_START_RU);
    const option = page.getByRole('option', { name: /Redmi Note 13/ });
    // The part of the name that is not marked is dark on the white list, not white like the first screen.
    const color = await option
      .locator('span')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    expect(color).not.toBe('rgb(255, 255, 255)');
    await option.click();
    await expect(page.getByRole('heading', { name: 'Redmi Note 13' })).toBeVisible();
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
    // "Price on request" waits under "All repairs".
    await page.locator('details.more summary').click();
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
    await expect(page.getByRole('button', { name: new RegExp(site.prices.barTitle) })).toBeVisible();
    await expect(search(page)).toHaveValue('');
    await expect(search(page)).toBeFocused();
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
    await expect(dock.getByRole('link', { name: site.book })).toBeInViewport();

    // The line above the title stands below the header, not under it.
    const header = await page.locator('.site-hd').boundingBox();
    const eyebrow = await page.getByText(site.top.eyebrow).boundingBox();
    expect(eyebrow?.y ?? 0).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0) + 16);

    await page.getByRole('button', { name: 'Galaxy A55' }).click();
    await expect(page.getByRole('heading', { name: 'Galaxy A55' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
});

test.describe('first screen and booking buttons', () => {
  test('the rating stands apart from the facts', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const rating = page.locator('.top__rating');
    await expect(rating).toBeVisible();
    const gap = await rating.evaluate((el) => {
      const facts = el.nextSibling;
      if (!facts) return null;
      const range = document.createRange();
      range.setStart(facts, 0);
      range.setEnd(facts, 1);
      const first = range.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      // On another line the facts start below the rating; on the same line there is a gap.
      return first.top >= box.bottom - 2 ? Infinity : first.left - box.right;
    });
    expect(gap).not.toBeNull();
    expect(gap ?? 0).toBeGreaterThanOrEqual(8);
  });

  test('the book buttons carry no discount, the form title does', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const book = page.getByRole('link', { name: site.book, exact: true }).filter({ visible: true }).first();
    await expect(book).toBeVisible();
    await expect(page.getByRole('link', { name: /10%/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: site.form.title })).toBeVisible();
    expect(site.form.title).toContain('10%');
  });
});
