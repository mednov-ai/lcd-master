import { expect, request as playwrightRequest, test, type APIRequestContext } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { admin, call, employee, openAs, signIn, unique } from './helpers';

/** Brand price grid (specs/catalog-admin, "Brand price grid"): prices of the whole brand, saved at once. */
const p = ru.admin.prices;
const rub = (sum: number) => ru.track.rub.replace('{sum}', new Intl.NumberFormat('ru-RU').format(sum));

interface Model {
  id: string;
  slug: string;
  name: string;
}

interface Brand {
  id: string;
  name: string;
  models: Model[];
}

const brands: string[] = [];

/** A brand of its own with two models, so tests never touch the seeded catalog. */
async function brandWithModels(api: APIRequestContext): Promise<Brand> {
  const name = unique('Brand');
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name });
  brands.push(brand.id);
  const models: Model[] = [];
  for (const [i, model] of ['Phone-a', 'Phone-b'].entries()) {
    const body = { brandId: brand.id, name: unique(model), sort: i };
    const created = await call<{ id: string; slug: string }>(api, 'POST', 'api/v1/admin/models', body);
    models.push({ id: created.id, slug: created.slug, name: body.name });
  }
  return { id: brand.id, name, models };
}

/** Hides the test brands and their models: they cannot be deleted, hidden ones never reach the site. */
test.afterEach(async ({ baseURL }) => {
  if (brands.length === 0) return;
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, admin());
  const all = await call<{ id: string; name: string; sort: number; version: number }[]>(
    api,
    'GET',
    'api/v1/admin/brands',
  );
  for (const id of brands.splice(0)) {
    const models = await call<
      { id: string; brandId: string; name: string; sort: number; aliases: string[] }[]
    >(api, 'GET', `api/v1/admin/models?brandId=${id}`);
    for (const m of models) await call(api, 'PUT', `api/v1/admin/models/${m.id}`, { ...m, visible: false });
    const brand = all.find((b) => b.id === id)!;
    await call(api, 'PUT', `api/v1/admin/brands/${id}`, { ...brand, visible: false });
  }
  await api.dispose();
});

async function signedApi(baseURL: string, account: { username: string; password: string; name: string }) {
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, account);
  return api;
}

async function firstService(api: APIRequestContext, brandId: string): Promise<string> {
  const grid = await call<{ groups: { services: { name: string }[] }[] }>(
    api,
    'GET',
    `api/v1/admin/brands/${brandId}/prices`,
  );
  return grid.groups[0].services[1].name;
}

test.describe('brand price grid', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 800, 'the phone layout is checked by the seller test');

  test('two prices changed in the grid are saved at once and shown on the site', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await signedApi(baseURL!, boss);
    const brand = await brandWithModels(api);
    const service = await firstService(api, brand.id);
    await openAs(page, boss, `admin/prices?brand=${brand.id}`);
    const [a, b] = brand.models;
    await page.getByLabel(`${a.name}, ${service}`).fill('4 990');
    await page.getByLabel(`${a.name}, ${service}`).press('Enter');
    await expect(page.getByLabel(`${b.name}, ${service}`)).toBeFocused();
    // "From" is typed right in the cell, as in the .xlsx file.
    await page.keyboard.type(`${ru.common.price.fromWord} 5990`);
    await expect(page.getByText(ru.admin.prices.grid.changed.few.replace('{n}', '2'))).toBeVisible();
    await page.getByRole('button', { name: p.saveAll }).click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await expect(page.getByLabel(`${a.name}, ${service}`)).toHaveValue('4990');

    await page.goto(`./?model=${b.slug}`);
    const row = page.getByRole('checkbox', { name: new RegExp(`^${service},`) });
    await expect(row).toContainText(ru.common.price.from.replace('{price}', rub(5990)));
    await page.goto(`./?model=${a.slug}`);
    await expect(page.getByRole('checkbox', { name: new RegExp(`^${service},`) })).toContainText(rub(4990));
    await api.dispose();
  });

  test('a save after someone else changed one of the prices saves nothing and keeps the input', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await signedApi(baseURL!, boss);
    const brand = await brandWithModels(api);
    const service = await firstService(api, brand.id);
    const [a, b] = brand.models;
    await openAs(page, boss, `admin/prices?brand=${brand.id}`);
    const other = await page.context().newPage();
    await other.goto(`admin/prices?brand=${brand.id}`);
    await other.getByLabel(`${b.name}, ${service}`).fill('1000');
    await other.getByRole('button', { name: p.saveAll }).click();
    await expect(other.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await other.close();

    await page.getByLabel(`${a.name}, ${service}`).fill('3000');
    await page.getByLabel(`${b.name}, ${service}`).fill('2000');
    await page.getByRole('button', { name: p.saveAll }).click();
    await expect(page.getByText(p.grid.staleText)).toBeVisible();
    await expect(page.getByLabel(`${a.name}, ${service}`)).toHaveValue('3000');
    await expect(page.getByLabel(`${b.name}, ${service}`)).toHaveValue('2000');

    const stored = await call<{ groups: { models: { cells: { priceRub: number | null }[] }[] }[] }>(
      api,
      'GET',
      `api/v1/admin/brands/${brand.id}/prices`,
    );
    expect(stored.groups[0].models[0].cells[1].priceRub).toBeNull();
    expect(stored.groups[0].models[1].cells[1].priceRub).toBe(1000);

    await page.getByRole('button', { name: p.refresh }).click();
    await page.getByRole('button', { name: p.saveAll }).click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await expect(page.getByLabel(`${b.name}, ${service}`)).toHaveValue('2000');
    await api.dispose();
  });

  test('a model has a plain "Prices" button on the models view', async ({ page, baseURL }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await signedApi(baseURL!, boss);
    const brand = await brandWithModels(api);
    await openAs(page, boss, `admin/prices?brand=${brand.id}&view=models`);
    await page.getByRole('link', { name: `${p.openPrices}: ${brand.models[0].name}` }).click();
    await expect(page.getByRole('heading', { name: `${brand.name} ${brand.models[0].name}` })).toBeVisible();
    await api.dispose();
  });
});

test('a seller sees the brand grid without inputs, and it fits the screen', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/prices');
  await expect(page.locator('.adm-grid__table').first()).toBeVisible();
  await expect(page.locator('.adm-grid__input')).toHaveCount(0);
  await expect(page.getByRole('button', { name: p.saveAll })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
