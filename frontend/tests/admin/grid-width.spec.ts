import { expect, test, type Locator, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { employee, openAs } from './helpers';

/**
 * Width of the prices section (specs/catalog-admin): the grid takes a wide window, everything has one left edge.
 * The seeded Apple is only read: it has phones with many services and watches with a few.
 */
const p = ru.admin.prices;
const MODEL_W = 180;
const PRICE_W = 120;
const BORDER = 2;
const EDGE = 16;

test.skip(({ viewport }) => (viewport?.width ?? 0) < 800, 'the grid is for a computer only');
test.use({ viewport: { width: 2000, height: 1000 } });

async function edges(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return { left: box.x, right: box.x + box.width, width: box.width };
}

const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.clientWidth);
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

function gridOf(page: Page, type: 'PHONE' | 'WATCH'): Locator {
  const table = page.getByRole('table', { name: p.grid.types[type] });
  return page.locator('.adm-grid__frame').filter({ has: table });
}

async function openApple(page: Page, baseURL: string) {
  await openAs(page, await employee(baseURL, ['ADMIN']), 'admin/prices');
  await expect(gridOf(page, 'PHONE')).toBeVisible();
}

test('a grid with many services takes the whole window, everything starts at one left edge', async ({
  page,
  baseURL,
}) => {
  await openApple(page, baseURL!);
  const width = await pageWidth(page);
  const phones = await edges(gridOf(page, 'PHONE'));
  expect(Math.abs(phones.left - EDGE)).toBeLessThanOrEqual(1);
  expect(Math.abs(phones.right - (width - EDGE))).toBeLessThanOrEqual(1);
  const title = page.getByRole('heading', { level: 1 });
  const save = page.getByRole('button', { name: p.saveAll });
  const brands = page.getByRole('navigation', { name: p.brands });
  for (const part of [title, brands, page.getByRole('search'), gridOf(page, 'WATCH'), save]) {
    expect(Math.abs((await edges(part)).left - EDGE)).toBeLessThanOrEqual(1);
  }
  // A few services do not stretch: their prices stand under the prices of the phones.
  const watches = gridOf(page, 'WATCH');
  const count = await watches.locator('tbody tr').first().locator('td').count();
  expect(Math.abs((await edges(watches)).width - (MODEL_W + count * PRICE_W + BORDER))).toBeLessThanOrEqual(
    1,
  );
  const over = await edges(gridOf(page, 'PHONE').locator('tbody tr').first().locator('td').nth(1));
  const under = await edges(watches.locator('tbody tr').first().locator('td').nth(1));
  expect(Math.abs(over.left - under.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(over.width - under.width)).toBeLessThanOrEqual(1);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  // The title does not jump between the tabs of the section.
  const before = await edges(title);
  await page.getByRole('link', { name: p.tabs.services, exact: true }).click();
  await expect(gridOf(page, 'PHONE')).toHaveCount(0);
  expect(Math.abs((await edges(title)).left - before.left)).toBeLessThanOrEqual(1);
});

test('one service leaves a grid of one column, the reset widens it again', async ({ page, baseURL }) => {
  await openApple(page, baseURL!);
  const phones = gridOf(page, 'PHONE');
  const select = page.getByLabel(p.grid.filter.service, { exact: true });
  await select.selectOption({ index: 1 });
  const one = MODEL_W + PRICE_W + BORDER;
  await expect.poll(async () => Math.abs((await edges(phones)).width - one)).toBeLessThanOrEqual(1);
  expect(Math.abs((await edges(phones)).left - EDGE)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: p.grid.filter.reset }).click();
  const full = (await pageWidth(page)) - 2 * EDGE;
  await expect.poll(async () => Math.abs((await edges(phones)).width - full)).toBeLessThanOrEqual(1);
});

test('the save bar covers the grid under it over the whole width', async ({ page, baseURL }) => {
  await openApple(page, baseURL!);
  const phones = await edges(gridOf(page, 'PHONE'));
  const button = (await page.getByRole('button', { name: p.saveAll }).boundingBox())!;
  const y = button.y + button.height / 2;
  for (const x of [phones.left + 5, phones.right - 5]) {
    const onBar = await page.evaluate(
      ([px, py]) => document.elementFromPoint(px, py)?.closest('.adm-savebar') != null,
      [x, y],
    );
    expect(onBar, `save bar at x=${x}`).toBe(true);
  }
});

test('the names stay over their columns, and a narrower window keeps the input', async ({
  page,
  baseURL,
}) => {
  await openApple(page, baseURL!);
  const phones = gridOf(page, 'PHONE');
  const cell = phones.locator('.adm-grid__input').first();
  await cell.fill('4321');
  await phones.locator('.adm-grid__scroll').evaluate((el) => (el.scrollLeft = 150));
  await phones
    .locator('tbody tr')
    .nth(20)
    .evaluate((row) => row.scrollIntoView({ block: 'center' }));
  const name = phones.locator('.adm-grid__head thead th').nth(4);
  const price = phones.locator('tbody tr').nth(20).locator('td').nth(3);
  await expect(async () => {
    const top = (await name.boundingBox())!;
    const under = (await price.boundingBox())!;
    const menu = (await page.locator('.adm-hd').boundingBox())!;
    expect(Math.abs(top.x - under.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(top.width - under.width)).toBeLessThanOrEqual(1);
    const head = (await phones.locator('.adm-grid__head').boundingBox())!;
    expect(Math.abs(head.y - (menu.y + menu.height))).toBeLessThanOrEqual(1);
  }).toPass();

  await page.setViewportSize({ width: 1000, height: 1000 });
  await expect
    .poll(async () => Math.abs((await edges(phones)).width - ((await pageWidth(page)) - 2 * EDGE)))
    .toBeLessThanOrEqual(1);
  await expect(cell).toHaveValue('4321');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
