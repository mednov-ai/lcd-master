import { expect, test, type Page } from '@playwright/test';
import { fromRub, site, stubSite, SYMPTOM, WATCH_SLUG } from './home-stubs';

/** Folded prices, "What happened?", six rows on view and the floating reminder (restyle-home-hero-first). */
const search = (page: Page) => page.getByRole('combobox', { name: site.search.label });
const service = (page: Page, name: string) => page.getByRole('checkbox', { name: new RegExp(`^${name},`) });
const bar = (page: Page) => page.getByRole('button', { name: new RegExp(site.prices.barTitle) });
const nudge = (page: Page) => page.getByRole('region', { name: site.nudge.label });
const more = (n: number) => site.panel.more.replace('{n}', String(n));

test.describe('first screen and folded prices', () => {
  test('the first screen has the photo, the search and "most repaired", no prices', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(site.top.titleA);
    await expect(search(page)).toBeInViewport();
    await expect(page.locator('.quick').first()).toBeInViewport();
    const photo = await page.locator('.top__photo').evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(photo).toMatch(/shop18-(1536|900)[^)]*\.webp/);
    await expect(page.locator('.svc')).toHaveCount(0);
    await expect(bar(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  });

  test('the bar leads back to the search and focuses it', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await bar(page).click();
    await expect(search(page)).toBeFocused();
    await expect(search(page)).toBeInViewport();
  });

  test('a pick opens the prices and scrolls to them; "Other model" folds them back', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await page.locator('.quick').first().getByRole('button', { name: 'iPhone 13' }).click();
    await expect(page.locator('.prices')).toHaveAttribute('data-open', 'true');
    await expect(page.getByRole('heading', { name: 'iPhone 13' })).toBeInViewport();
    await service(page, 'Screen').click();

    await page.getByRole('button', { name: site.panel.change }).click();
    await expect(page.locator('.prices')).toHaveAttribute('data-open', 'false');
    await expect(bar(page)).toBeVisible();
    await expect(search(page)).toBeFocused();
    await expect(page).not.toHaveURL(/model=/);
    await page.locator('.quick').first().getByRole('button', { name: 'iPhone 13' }).click();
    await expect(service(page, 'Screen')).toHaveAttribute('aria-checked', 'false');
  });

  test('a shared link has the prices open at once', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await expect(page.locator('.prices')).toHaveAttribute('data-open', 'true');
    await expect(bar(page)).toHaveCount(0);
  });
});

test.describe('prices of a model', () => {
  test('six services with a price on view, the other fourteen under "All repairs"', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    await expect(page.locator('.panel__main > .panel__list .svc')).toHaveCount(6);
    const all = page.locator('details.more');
    await expect(all.locator('summary')).toHaveText(more(14));
    await expect(service(page, 'Extra 7')).toBeHidden();
    await all.locator('summary').click();
    await expect(service(page, 'Extra 7')).toBeVisible();
  });

  test('a symptom ticks its service, a second press unticks it', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    const screen = page.getByRole('button', { name: SYMPTOM.screen });
    await screen.click();
    await expect(screen).toHaveAttribute('aria-pressed', 'true');
    await expect(service(page, 'Screen')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.total b')).toHaveText(fromRub(3890));
    await screen.click();
    await expect(service(page, 'Screen')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('.total')).toHaveCount(0);
  });

  test('a symptom of a service under "All repairs" opens the list', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    await page.getByRole('button', { name: SYMPTOM.water }).click();
    await expect(page.locator('details.more')).toHaveAttribute('open', '');
    await expect(service(page, 'Water')).toBeVisible();
    await expect(service(page, 'Water')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.total b')).toHaveText(site.panel.onRequest);
  });

  test('a model whose services have no symptoms has no "What happened?"', async ({ page }) => {
    await stubSite(page);
    await page.route('**/api/v1/models/*/prices', (route) =>
      route.fulfill({
        json: {
          slug: 'xiaomi-redmi-note-13',
          name: 'Redmi Note 13',
          brand: 'Xiaomi',
          deviceType: 'PHONE',
          services: [
            {
              serviceId: 'a',
              name: 'A',
              priceRub: 900,
              fromPrice: false,
              durationMinutes: null,
              symptom: null,
            },
          ],
        },
      }),
    );
    await page.goto('./?model=xiaomi-redmi-note-13');
    await expect(page.getByRole('heading', { name: 'Redmi Note 13' })).toBeVisible();
    await expect(page.getByText(site.panel.ask)).toHaveCount(0);
    await expect(page.locator('details.more')).toHaveCount(0);
  });
});

test.describe('price reminder', () => {
  test('hidden on the first screen, shown at the reviews; a press goes back to the search', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./');
    await expect(nudge(page)).not.toHaveClass(/is-shown/);
    await page.locator('#visit').scrollIntoViewIfNeeded();
    await expect(nudge(page)).toHaveClass(/is-shown/);
    await expect(nudge(page)).toBeInViewport();
    await nudge(page).getByRole('button').click();
    await expect(search(page)).toBeFocused();
    await expect(nudge(page)).not.toHaveClass(/is-shown/);
  });

  test('with ticked services it shows the model, the "from" total and "Book"', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
    await page.getByRole('button', { name: SYMPTOM.screen }).click();
    await page.getByRole('button', { name: SYMPTOM.port }).click();
    await page.locator('#where').scrollIntoViewIfNeeded();
    await expect(nudge(page)).toHaveClass(/is-shown/);
    await expect(nudge(page)).toContainText('iPhone 11');
    await expect(nudge(page)).toContainText(fromRub(6380));
    await expect(nudge(page).getByRole('link', { name: site.nudge.book })).toHaveAttribute('href', '#book');
    // Over the request form the reminder steps away: it would cover the form.
    await page.locator('#book').scrollIntoViewIfNeeded();
    await expect(nudge(page)).not.toHaveClass(/is-shown/);
  });

  test('on a phone it stands above "Call / Book" and does not cover them', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) > 400, 'phone layout');
    await stubSite(page);
    await page.goto('./');
    await page.locator('#visit').scrollIntoViewIfNeeded();
    await expect(nudge(page)).toHaveClass(/is-shown/);
    await page.waitForTimeout(450);
    const reminder = (await nudge(page).boundingBox())!;
    const dock = (await page.getByRole('group', { name: site.dock.label, exact: true }).boundingBox())!;
    expect(reminder.y + reminder.height).toBeLessThanOrEqual(dock.y);
  });
});

test.describe('points', () => {
  test('both points, the workshop, master and kiosk photos whole, and the way to the map', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./');
    const visit = page.locator('#visit');
    await visit.scrollIntoViewIfNeeded();
    await expect(visit.getByRole('heading', { level: 2 })).toContainText(site.visit.titleA);
    for (const point of Object.values(site.points))
      await expect(visit.getByText(point.title, { exact: true })).toBeVisible();
    for (const name of [site.visit.workshopAlt, site.visit.masterAlt, site.visit.kioskAlt]) {
      const photo = visit.getByRole('img', { name });
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveAttribute('loading', 'lazy');
      await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      // Shown whole: the frame keeps the photo's own proportions, nothing is cut off.
      const ratios = await photo.evaluate((img: HTMLImageElement) => [
        img.clientWidth / img.clientHeight,
        img.naturalWidth / img.naturalHeight,
      ]);
      expect(Math.abs(ratios[0] - ratios[1])).toBeLessThan(0.02);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
    await visit.getByRole('link', { name: site.visit.route }).click();
    await expect(page.locator('#where')).toBeInViewport();
  });
});

test.describe('real photos', () => {
  const repairPhoto = (page: Page, name: string) => page.locator('.panel').getByRole('img', { name });

  test('no repair photo is asked for until a model is chosen', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => {
      if (/fix-(phone|watch|tablet|laptop)/.test(request.url())) asked.push(request.url());
    });
    await stubSite(page);
    await page.goto('./');
    await expect(bar(page)).toBeVisible();
    await expect(page.locator('.panel__photo')).toHaveCount(0);
    expect(asked).toEqual([]);
  });

  test('a phone gets the phone photo with a caption, the first price stands above it on a phone', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    const photo = repairPhoto(page, site.panel.photo.PHONE.alt);
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('.panel__photo figcaption')).toHaveText(site.panel.photo.PHONE.caption);
    if (page.viewportSize()!.width <= 400) {
      // The rows slide in: compare once they stand still.
      await expect(async () => {
        const firstPrice = (await page.locator('.svc').first().boundingBox())!;
        // The rows on view; the rest are folded under "All repairs".
        const lastPrice = (await page.locator('.panel__list').first().boundingBox())!;
        const box = (await photo.boundingBox())!;
        const model = (await page.getByRole('heading', { name: 'iPhone 13' }).boundingBox())!;
        expect(firstPrice.y).toBeGreaterThan(model.y);
        expect(box.y).toBeGreaterThan(lastPrice.y + lastPrice.height);
      }).toPass({ timeout: 3000 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  });

  test('a watch gets the watch photo', async ({ page }) => {
    await stubSite(page);
    await page.goto(`./?model=${WATCH_SLUG}`);
    await expect(repairPhoto(page, site.panel.photo.WATCH.alt)).toBeVisible();
    await expect(repairPhoto(page, site.panel.photo.PHONE.alt)).toHaveCount(0);
  });

  test('the equipment photo with one line stands between the reviews and the points', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const photo = page.getByRole('img', { name: site.gear.alt });
    await photo.scrollIntoViewIfNeeded();
    await expect(photo).toHaveAttribute('loading', 'lazy');
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByText(site.gear.caption, { exact: true })).toBeVisible();
    const box = (await photo.boundingBox())!;
    const reviews = (await page.locator('#reviews').boundingBox())!;
    const visit = (await page.locator('#visit').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(reviews.y + reviews.height);
    expect(box.y + box.height).toBeLessThan(visit.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  });
});
