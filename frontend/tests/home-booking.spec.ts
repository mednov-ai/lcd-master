import { expect, test, type Page } from '@playwright/test';
import { site, stubSite } from './home-stubs';

const form = (page: Page) => page.locator('#book');

async function fill(page: Page, phone: string, consent = true) {
  await form(page).getByLabel(site.form.name).fill('Ivan');
  await form(page).getByLabel(site.form.phone).fill(phone);
  if (consent)
    await form(page)
      .getByRole('checkbox', { name: new RegExp(site.form.consent) })
      .check();
}

const send = (page: Page) => form(page).getByRole('button', { name: site.form.send }).click();

test.describe('booking', () => {
  test('the request carries the model and the ticked services', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await page.getByRole('checkbox', { name: /^Screen,/ }).click();
    await expect(form(page).getByText('iPhone 13')).toBeVisible();
    await fill(page, '+7 916 123-45-67');
    await send(page);
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toBeVisible();
    expect(stubs.requests).toEqual([
      {
        name: 'Ivan',
        phone: '+7 916 123-45-67',
        modelSlug: 'apple-iphone-13',
        serviceIds: ['screen'],
        comment: null,
        consent: true,
        website: null,
      },
    ]);
  });

  test('a short phone and a missing consent stop the form before the server', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    await fill(page, '12345', false);
    await send(page);
    await expect(form(page).getByText(site.form.phoneBad)).toBeVisible();
    await expect(form(page).getByText(site.form.consentRequired)).toBeVisible();
    expect(stubs.requests).toEqual([]);
  });

  test('a field error from the server is shown at the field and in the toast', async ({ page }) => {
    await stubSite(page, {
      requestAnswer: {
        status: 400,
        json: {
          code: 'error.validation',
          message: 'Check the form',
          fields: { phone: 'Phone is not valid' },
        },
      },
    });
    await page.goto('./');
    await fill(page, '+7 999 000-00-00');
    await send(page);
    await expect(form(page).getByText('Phone is not valid')).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'Check the form' })).toBeVisible();
  });

  test('too many requests: the server text with the phone number appears in the toast', async ({ page }) => {
    await stubSite(page, {
      requestAnswer: {
        status: 429,
        json: {
          code: 'request.rate-limited',
          message: 'Too many requests, call +7 (963) 656-43-12',
          fields: {},
        },
      },
    });
    await page.goto('./');
    await fill(page, '+7 916 123-45-67');
    await send(page);
    await expect(page.getByRole('alert').filter({ hasText: '+7 (963) 656-43-12' })).toBeVisible();
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toHaveCount(0);
  });

  test('after a service is ticked the book button glints once', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await expect(page.locator('.btn--glint')).toHaveCount(0);
    await page.getByRole('checkbox', { name: /^Screen,/ }).click();
    expect(await page.locator('.btn--glint').count()).toBeGreaterThan(0);
  });
});

test.describe('points and reviews', () => {
  test('both points with route links and the reviews with ratings', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const points = page.locator('.map__pt');
    await expect(points).toHaveCount(2);
    await expect(points.nth(1)).toContainText(site.points['160362000865'].note);
    await expect(points.nth(1).getByRole('link', { name: site.map.route })).toHaveAttribute(
      'href',
      /yandex\.ru\/maps/,
    );
    await points.nth(1).getByRole('button').click();
    await expect(points.nth(1)).toHaveClass(/is-on/);

    await expect(page.locator('.rv:not(.rv--copy)')).toHaveCount(2);
    await expect(page.locator('.rv-src a').first()).toContainText(
      site.reviews.count.many.replace('{n}', '349'),
    );
  });

  test('if the maps script fails, the addresses stay and no error shows', async ({ page }) => {
    await stubSite(page, { mapsKey: 'test-key' });
    await page.route('https://api-maps.yandex.ru/**', (route) => route.abort());
    await page.goto('./');
    await expect(page.locator('.map__pt')).toHaveCount(2);
    await expect(page.locator('.map__frame')).toBeAttached();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('each point says what it does, and "repairs at" next to booking marks the repair point', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    const points = page.locator('.map__pt');
    await expect(points.nth(0)).toContainText(site.points['7858604854'].offer);
    await expect(points.nth(1)).toContainText(site.points['160362000865'].offer);
    await expect(page.locator('.site-ft__points li')).toHaveCount(2);
    await expect(page.locator('.site-ft').getByRole('link', { name: site.footer.staff })).toHaveAttribute(
      'href',
      /\/admin$/,
    );

    const repair = site.points['7858604854'].title;
    await form(page).getByRole('link', { name: repair }).click();
    await expect(points.nth(0)).toHaveClass(/is-on/);
    await expect(page).toHaveURL(/#where$/);
  });
});
