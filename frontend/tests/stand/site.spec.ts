import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };

// Read-only checks against the real API of the stand: nothing is written there.
const site = ru.site;
// "aifon 13": iPhone 13 typed in Russian.
const IPHONE_13_RU = '\u0430\u0439\u0444\u043E\u043D 13';
// "Broken screen" and "Display replacement": the first symptom and its service (changelog 015).
const BROKEN_SCREEN = '\u0420\u0430\u0437\u0431\u0438\u0442 \u044d\u043a\u0440\u0430\u043d';
const DISPLAY = '\u0417\u0430\u043c\u0435\u043d\u0430 \u0434\u0438\u0441\u043f\u043b\u0435\u044f';

interface Catalog {
  models: { slug: string; name: string }[];
  favorites: string[];
}

async function catalog(page: Page): Promise<Catalog> {
  const response = await page.request.get('api/v1/catalog');
  expect(response.ok()).toBe(true);
  return (await response.json()) as Catalog;
}

/** Errors of the page's own scripts; third-party frames (the map widget) are not ours. */
function ownErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    const url = message.location().url;
    if (message.type() === 'error' && url.startsWith(new URL(page.url() || 'about:blank').origin)) {
      errors.push(message.text());
    }
  });
  return errors;
}

test('a popular model opens real prices with one tap', async ({ page }) => {
  const errors = ownErrors(page);
  await page.goto('./');
  // No prices on the first screen: they are folded into a bar until a model is chosen.
  await expect(page.locator('.prices')).toHaveAttribute('data-open', 'false');
  await expect(page.locator('.svc')).toHaveCount(0);
  const data = await catalog(page);
  const first = data.models.find((m) => m.slug === data.favorites[0]);
  expect(first).toBeDefined();
  await page.getByRole('button', { name: first!.name, exact: true }).click();
  await expect(page.getByRole('heading', { name: first!.name, exact: true })).toBeVisible();
  await expect(page.locator('.prices')).toHaveAttribute('data-open', 'true');
  await expect(page.locator('.svc').first()).toBeInViewport();
  await expect(page).toHaveURL(new RegExp(`[?&]model=${first!.slug}$`));
  expect(errors).toEqual([]);
});

test('a shared link without the trailing slash keeps its model', async ({ page, baseURL }) => {
  const withoutSlash = new URL(baseURL!).pathname.replace(/\/$/, '');
  await page.goto(`${withoutSlash}?model=apple-iphone-13`);
  await expect(page.getByRole('heading', { name: 'iPhone 13', exact: true })).toBeVisible();
});

test('Russian words find the model and Enter opens its prices', async ({ page }) => {
  await page.goto('./');
  const field = page.getByRole('combobox', { name: site.search.label });
  await field.fill(IPHONE_13_RU);
  await expect(page.getByRole('option').first()).toContainText('iPhone 13');
  await field.press('Enter');
  await expect(page.getByRole('heading', { name: /^iPhone 13/ })).toBeVisible();
});

test('iPhone 11: six repairs on view, "Broken screen" ticks the display replacement', async ({ page }) => {
  await page.goto('./?model=apple-iphone-11');
  await expect(page.locator('.panel__main > .panel__list .svc')).toHaveCount(6);
  await expect(page.locator('details.more summary')).toBeVisible();
  await page.getByRole('button', { name: BROKEN_SCREEN }).click();
  await expect(page.getByRole('checkbox', { name: new RegExp(`^${DISPLAY},`) })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.locator('.total')).toBeVisible();
});

test('the price reminder comes up below the first screen and leads back to the search', async ({ page }) => {
  await page.goto('./');
  const nudge = page.getByRole('region', { name: site.nudge.label });
  await expect(nudge).not.toHaveClass(/is-shown/);
  await page.locator('#visit').scrollIntoViewIfNeeded();
  await expect(nudge).toHaveClass(/is-shown/);
  await nudge.getByRole('button').click();
  await expect(page.getByRole('combobox', { name: site.search.label })).toBeFocused();
});

test('both points and the reviews from Yandex Maps are on the page', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.map__pt')).toHaveCount(2);
  const reviews = await (await page.request.get('api/v1/reviews')).json();
  if (reviews.reviews.length > 0) await expect(page.locator('.rv').first()).toBeVisible();
  await expect(page.locator('.rv-src a')).toHaveCount(reviews.sources.length);
});

test('an unknown tracking code says so', async ({ page }) => {
  await page.goto('o/zzzzzzzzzzzzzzzzzzzzzz');
  await expect(page.getByText(ru.track.notFoundTitle)).toBeVisible();
});

test('the admin opens with its login form', async ({ page }) => {
  await page.goto('admin/');
  await expect(page.getByLabel(ru.admin.login.password, { exact: true })).toBeVisible();
});

test('the stand is closed from search engines', async ({ page }) => {
  for (const path of ['./', 'api/v1/catalog']) {
    const response = await page.request.get(path);
    expect(response.headers()['x-robots-tag']).toContain('noindex');
  }
});

test('the site icons are images under the site path, for Safari too', async ({ page, baseURL }) => {
  await page.goto('./');
  const base = new URL(baseURL!).pathname;
  const hrefs = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href') ?? ''));
  expect(hrefs.length).toBe(4);
  for (const href of hrefs) {
    expect(href.startsWith(base), href).toBe(true);
    const response = await page.request.get(new URL(href, baseURL).toString());
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toMatch(/^image\//);
  }
});
