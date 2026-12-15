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
async function brandWithModels(api: APIRequestContext, names = ['Phone-a', 'Phone-b']): Promise<Brand> {
  const name = unique('Brand');
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name });
  brands.push(brand.id);
  const models: Model[] = [];
  for (const [i, model] of names.entries()) {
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

async function services(api: APIRequestContext, brandId: string): Promise<string[]> {
  const grid = await call<{ groups: { services: { name: string }[] }[] }>(
    api,
    'GET',
    `api/v1/admin/brands/${brandId}/prices`,
  );
  return grid.groups[0].services.map((s) => s.name);
}

async function firstService(api: APIRequestContext, brandId: string): Promise<string> {
  return (await services(api, brandId))[1];
}

const f = p.grid.filter;
const shownText = (shown: number, total: number) =>
  (total === 1 ? f.shown.one : f.shown.many).replace('{shown}', String(shown)).replace('{n}', String(total));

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

  test('the filters narrow the rows and columns, and input in hidden rows is still saved', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await signedApi(baseURL!, boss);
    const brand = await brandWithModels(api, ['Phone-13', 'Phone-13 Pro', 'Phone-14']);
    const [first, second] = await services(api, brand.id);
    const [m13, m13pro, m14] = brand.models;
    await openAs(page, boss, `admin/prices?brand=${brand.id}`);

    await page.getByLabel(`${m13.name}, ${first}`).fill('3000');
    const search = page.getByRole('searchbox', { name: f.search });
    await search.fill(m13pro.name.toUpperCase());
    await expect(page.getByLabel(`${m13pro.name}, ${first}`)).toBeVisible();
    await expect(page.getByLabel(`${m13.name}, ${first}`)).toHaveCount(0);
    await expect(page.getByText(shownText(1, 3))).toBeVisible();

    await search.fill('');
    await page.getByLabel(f.service, { exact: true }).selectOption(second);
    await expect(page.getByLabel(`${m14.name}, ${second}`)).toBeVisible();
    await expect(page.getByLabel(`${m14.name}, ${first}`)).toHaveCount(0);
    // Enter goes down over the rows left, arrows over the one column left.
    await page.getByLabel(`${m13.name}, ${second}`).press('Enter');
    await expect(page.getByLabel(`${m13pro.name}, ${second}`)).toBeFocused();

    await page.getByLabel(`${m14.name}, ${second}`).fill('1500');
    await page.getByRole('checkbox', { name: f.noPrice }).check();
    await expect(page.getByLabel(`${m14.name}, ${second}`)).toHaveCount(0);
    await page.getByRole('checkbox', { name: f.noPrice }).uncheck();
    await page.getByRole('checkbox', { name: f.changed }).check();
    await page.getByLabel(f.service, { exact: true }).selectOption('');
    await expect(page.getByLabel(`${m13pro.name}, ${first}`)).toHaveCount(0);
    await expect(page.getByLabel(`${m14.name}, ${second}`)).toHaveValue('1500');

    await page.getByRole('checkbox', { name: f.changed }).uncheck();
    await search.fill('nokia');
    await expect(page.getByText(f.nothing)).toBeVisible();
    // Both prices are saved, though neither row is on screen.
    await expect(page.getByText(ru.admin.prices.grid.changed.few.replace('{n}', '2'))).toBeVisible();
    await page.getByRole('button', { name: p.saveAll }).click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await page.getByRole('button', { name: f.reset }).click();
    await expect(page.getByLabel(`${m13.name}, ${first}`)).toHaveValue('3000');
    await expect(page.getByLabel(`${m14.name}, ${second}`)).toHaveValue('1500');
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

test('the service names stay under the admin header while the page scrolls down the grid', async ({
  page,
  baseURL,
}) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await signedApi(baseURL!, boss);
  const names = Array.from({ length: 30 }, (_, i) => `Phone-${i}`);
  const brand = await brandWithModels(api, names);
  await openAs(page, boss, `admin/prices?brand=${brand.id}`);
  const head = page.locator('.adm-grid__head thead th').nth(1);
  const menu = page.locator('.adm-hd');
  const middle = page.getByRole('link', { name: brand.models[20].name });
  // The page itself scrolls, whatever the pointer is over: the names follow it down.
  await middle.evaluate((link) => {
    const top = document.querySelector('.adm-hd')!.getBoundingClientRect().bottom;
    window.scrollBy(0, link.getBoundingClientRect().top - top - 200);
  });
  await expect(async () => {
    const headBox = (await head.boundingBox())!;
    const menuBox = (await menu.boundingBox())!;
    expect(Math.abs(headBox.y - (menuBox.y + menuBox.height))).toBeLessThanOrEqual(2);
  }).toPass();
  await expect(head).toBeInViewport();
  await expect(middle).toBeInViewport();
  await expect(page.getByRole('button', { name: p.saveAll })).toBeInViewport();
  // Past the table the names leave with it.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const table = (await page.locator('.adm-grid__rows').boundingBox())!;
  const headBox = (await head.boundingBox())!;
  expect(headBox.y + headBox.height).toBeLessThanOrEqual(table.y + table.height);
  await api.dispose();
});

test('the service names stand still under the header in every frame of a wheel scroll', async ({
  page,
  baseURL,
}) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await signedApi(baseURL!, boss);
  const brand = await brandWithModels(
    api,
    Array.from({ length: 40 }, (_, i) => `Phone-${i}`),
  );
  await openAs(page, boss, `admin/prices?brand=${brand.id}`);
  await expect(page.getByRole('link', { name: brand.models[0].name })).toBeVisible();
  // Held by CSS sticky, not moved by script after the scroll.
  const head = page.locator('.adm-grid__head');
  expect(await head.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
  // Every frame of a smooth wheel scroll: the names stay right under the menu once they reached it.
  const box = await page.locator('.adm-grid__frame').boundingBox();
  await page.mouse.move(box!.x + 200, 300);
  const gaps = page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const seen: number[] = [];
        const frame = () => {
          const menu = document.querySelector('.adm-hd')!.getBoundingClientRect().bottom;
          const names = document.querySelector('.adm-grid__head')!.getBoundingClientRect().top;
          if (names <= menu + 0.5) seen.push(Math.abs(names - menu));
          if (seen.length < 40) requestAnimationFrame(frame);
          else done(seen);
        };
        requestAnimationFrame(frame);
      }),
  );
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 120);
  expect(Math.max(...(await gaps))).toBeLessThanOrEqual(0.5);
  // Sideways the names move with their columns.
  const rows = page.locator('.adm-grid__scroll');
  await rows.evaluate((el) => (el.scrollLeft = 150));
  const name = page.locator('.adm-grid__head thead th').nth(2);
  const cell = page.locator('.adm-grid__rows tbody tr').first().locator('td').nth(1);
  await expect(async () => {
    const a = (await name.boundingBox())!;
    const b = (await cell.boundingBox())!;
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
  }).toPass();
  await api.dispose();
});

test('the admin header links to the site, and the site links back', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller);
  await page.getByRole('banner').getByRole('link', { name: ru.admin.menu.site }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: ru.site.header.admin }).click();
  await expect(page.getByRole('navigation', { name: ru.admin.title })).toBeVisible();
  // After signing out the site no longer offers the admin.
  await page.getByRole('button', { name: ru.admin.menu.logout }).click();
  await expect(page.getByRole('heading', { name: ru.admin.login.title })).toBeVisible();
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('banner').getByRole('link', { name: ru.site.header.admin })).toHaveCount(0);
});

test('on a phone the search is in view and the other filters open under "Filters"', async ({
  page,
  baseURL,
  viewport,
}) => {
  test.skip((viewport?.width ?? 0) > 640, 'the button is for a phone only');
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await signedApi(baseURL!, boss);
  const brand = await brandWithModels(api);
  const [, second] = await services(api, brand.id);
  await openAs(page, boss, `admin/prices?brand=${brand.id}`);
  await expect(page.getByRole('searchbox', { name: f.search })).toBeVisible();
  const service = page.getByLabel(f.service, { exact: true });
  await expect(service).toBeHidden();
  await page.getByRole('button', { name: f.more, exact: true }).click();
  await service.selectOption(second);
  await page.getByRole('checkbox', { name: f.noPrice }).check();
  await expect(page.getByRole('button', { name: f.moreCount.replace('{n}', '2') })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(page.getByLabel(`${brand.models[0].name}, ${second}`)).toBeVisible();
  await api.dispose();
});

test('a seller sees the brand grid without inputs, and it fits the screen', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/prices');
  await expect(page.locator('.adm-grid__rows').first()).toBeVisible();
  await expect(page.locator('.adm-grid__input')).toHaveCount(0);
  await expect(page.getByRole('button', { name: p.saveAll })).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
