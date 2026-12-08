import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import ExcelJS from 'exceljs';
import { readFile } from 'node:fs/promises';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { admin, call, employee, openAs, signIn, unique } from './helpers';

/** Price sheet .xlsx (specs/price-sheet): download, edit, upload, read the report, apply. */
const s = ru.admin.prices.sheet;
const rub = (sum: number) => ru.track.rub.replace('{sum}', new Intl.NumberFormat('ru-RU').format(sum));

interface Model {
  slug: string;
  name: string;
}

const brands: string[] = [];

/** A brand of its own with two models without prices: the sheet puts them in one row. */
async function brandWithModels(api: APIRequestContext): Promise<{ id: string; models: Model[] }> {
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name: unique('Brand') });
  brands.push(brand.id);
  const models: Model[] = [];
  for (const [i, model] of ['Sheet-a', 'Sheet-b'].entries()) {
    const body = { brandId: brand.id, name: unique(model), sort: i };
    const created = await call<{ slug: string }>(api, 'POST', 'api/v1/admin/models', body);
    models.push({ slug: created.slug, name: body.name });
  }
  return { id: brand.id, models };
}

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

/** Downloads the sheet from the page, as the administrator does. */
async function download(page: Page): Promise<ExcelJS.Workbook> {
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: s.download }).click();
  const file = await (await waiting).path();
  const book = new ExcelJS.Workbook();
  const bytes = await readFile(file);
  await book.xlsx.load(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  );
  return book;
}

/** Writes [value] into the cell of [service] in the price row of [names] (the first sheet that has the row). */
function setCell(book: ExcelJS.Workbook, names: string, service: string, value: string | number) {
  for (const sheet of book.worksheets) {
    let column = 0;
    sheet.getRow(1).eachCell((cell, index) => {
      if (cell.text === service) column = index;
    });
    for (let index = 2; index <= sheet.rowCount; index++) {
      const row = sheet.getRow(index);
      if (row.getCell(2).text !== names || column === 0) continue;
      row.getCell(column).value = value;
      return;
    }
  }
  throw new Error(`no row ${names}`);
}

async function upload(page: Page, book: ExcelJS.Workbook) {
  const buffer = Buffer.from(await book.xlsx.writeBuffer());
  await page.getByLabel(s.file).setInputFiles({
    name: 'prices.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer,
  });
}

async function setup(page: Page, baseURL: string) {
  const boss = await employee(baseURL, ['ADMIN']);
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, boss);
  const brand = await brandWithModels(api);
  const grid = await call<{ groups: { services: { name: string }[] }[] }>(
    api,
    'GET',
    `api/v1/admin/brands/${brand.id}/prices`,
  );
  await api.dispose();
  await openAs(page, boss, 'admin/prices/sheet');
  const names = brand.models.map((m) => m.name).join('; ');
  return { models: brand.models, names, service: grid.groups[0].services[1].name };
}

test.describe('price sheet', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 800, 'one path is enough');

  test('a price changed in the file is shown in the report and on the site after apply', async ({
    page,
    baseURL,
  }) => {
    const { models, names, service } = await setup(page, baseURL!);
    const book = await download(page);
    setCell(book, names, service, '4 990 ₽');
    await upload(page, book);
    await expect(page.getByRole('heading', { name: s.changes })).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(models[1].name) })).toContainText(rub(4990));
    await page.getByRole('button', { name: s.apply }).click();
    await expect(page.getByRole('status').filter({ hasText: s.applied })).toBeVisible();

    await page.goto(`./?model=${models[1].slug}`);
    const row = page.getByRole('checkbox', { name: new RegExp(`^${service},`) });
    await expect(row).toContainText(rub(4990));
  });

  test('the whole price list downloaded and uploaded as it is changes nothing', async ({ page, baseURL }) => {
    await setup(page, baseURL!);
    // The real catalog with "from" prices as text ("ot 5490") goes round Excel without a change.
    await upload(page, await download(page));
    await expect(page.getByText(s.nothing)).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: s.errors })).toHaveCount(0);
  });

  test('a file with text instead of a price shows the error and cannot be applied', async ({
    page,
    baseURL,
  }) => {
    const { names, service } = await setup(page, baseURL!);
    const book = await download(page);
    // "dorogo" (expensive) typed in Russian.
    setCell(book, names, service, '\u0434\u043e\u0440\u043e\u0433\u043e');
    await upload(page, book);
    await expect(page.getByRole('alert').filter({ hasText: s.errors })).toContainText(service);
    await expect(page.getByRole('button', { name: s.apply })).toHaveCount(0);
  });
});

test('a seller has no sheet tab', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/prices');
  await expect(page.getByRole('link', { name: ru.admin.prices.tabs.sheet })).toHaveCount(0);
});
