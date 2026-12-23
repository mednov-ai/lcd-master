import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import names from '../../src/admin/names/names.fixture.json' with { type: 'json' };
import { call, employee, openAs, signIn, unique, type Account } from './helpers';

/** The admin on a phone (specs/admin-mobile): bottom bar by roles, orders, the order, prices by model. */
const a = ru.admin;
const DAY_MS = 86_400_000;

test.beforeEach(({ viewport }) => {
  test.skip((viewport?.width ?? 0) > 640, 'the phone view only');
});

function bar(page: Page) {
  return page.getByRole('navigation', { name: a.menu.bar });
}

async function signedApi(baseURL: string, account: Account): Promise<APIRequestContext> {
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, account);
  return api;
}

interface Named {
  id: string;
  name: string;
  sort: number;
  version: number;
}

/** Hides the test brand and its model after the run: models cannot be deleted. */
async function hideBrand(api: APIRequestContext, brandId: string): Promise<void> {
  const models = await call<Named[]>(api, 'GET', `api/v1/admin/models?brandId=${brandId}`);
  for (const m of models) await call(api, 'PUT', `api/v1/admin/models/${m.id}`, { ...m, visible: false });
  const brands = await call<Named[]>(api, 'GET', 'api/v1/admin/brands');
  const brand = brands.find((b) => b.id === brandId)!;
  await call(api, 'PUT', `api/v1/admin/brands/${brandId}`, { ...brand, visible: false });
}

interface Created {
  id: string;
  number: string;
  version: number;
}

async function order(api: APIRequestContext, device: string, due?: Date): Promise<Created> {
  const points = await call<{ id: string }[]>(api, 'GET', 'api/v1/admin/points');
  return call<Created>(api, 'POST', 'api/v1/admin/orders', {
    phone: `+7916${String(Date.now()).slice(-7)}`,
    pointId: points[0].id,
    deviceName: device,
    problem: 'Glass',
    dueAt: due?.toISOString(),
  });
}

test('the bottom bar follows the roles: Accept for a seller, My orders for a master', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin');
  await expect(page.getByRole('navigation', { name: a.title })).toBeHidden();
  for (const label of [a.menu.orders, a.menu.requests, a.menu.newOrder, a.menu.prices, a.menu.more]) {
    await expect(bar(page).getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
  }
  await bar(page).getByRole('link', { name: a.menu.newOrder }).click();
  await expect(page.getByRole('heading', { name: a.order.newTitle })).toBeVisible();
  await expect(
    page.locator('.adm-intake__foot').getByRole('button', { name: a.order.create }),
  ).toBeInViewport();

  const master = await employee(baseURL!, ['MASTER']);
  await page.context().clearCookies();
  await openAs(page, master, 'admin');
  await expect(bar(page).getByRole('link', { name: new RegExp(`^${a.menu.requests}`) })).toHaveCount(0);
  await bar(page).getByRole('link', { name: a.menu.myOrders }).click();
  await expect(page).toHaveURL(/mine=1/);
  await expect(page.getByRole('button', { name: new RegExp(`^${a.orders.mine}`) })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('More holds security, the site and sign-out; administrator sections only for the administrator', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin');
  await bar(page).getByRole('link', { name: a.menu.more }).click();
  await expect(page.locator('.adm-more__card').getByText(seller.name)).toBeVisible();
  await expect(page.getByRole('link', { name: a.menu.security })).toBeVisible();
  await expect(page.getByRole('link', { name: a.menu.staff })).toHaveCount(0);
  await expect(page.getByRole('link', { name: a.more.site })).toBeVisible();
  await page.getByRole('button', { name: a.more.logout }).click();
  await expect(page.getByRole('heading', { name: a.login.title })).toBeVisible();

  const boss = await employee(baseURL!, ['ADMIN']);
  await openAs(page, boss, 'admin/more');
  await expect(page.getByRole('link', { name: a.menu.staff })).toBeVisible();
  await expect(page.getByRole('link', { name: a.menu.speed })).toBeVisible();
});

test('overdue keeps orders past due, a folded group stays folded after a reload', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  const api = await signedApi(baseURL!, seller);
  const device = unique('Late');
  const late = await order(api, device, new Date(Date.now() - DAY_MS));
  await openAs(page, seller, `admin?q=${device}`);
  await page.getByRole('button', { name: new RegExp(`^${a.orders.overdue}`) }).click();
  await expect(page).toHaveURL(/overdue=1/);
  await expect(page.getByRole('link', { name: new RegExp(late.number) })).toBeVisible();

  await page.goto(`admin?q=${device}`);
  const accepted = ru.admin.status.ACCEPTED;
  const head = page.getByRole('button', { name: new RegExp(`^${accepted} · `) });
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  await head.click();
  await expect(page.getByRole('link', { name: new RegExp(late.number) })).toBeHidden();
  await page.reload();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await head.click();
  await api.dispose();
});

test('a master sees Ready first on an order in repair, the rest under Another status', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  const api = await signedApi(baseURL!, seller);
  const created = await order(api, unique('Repair'));
  await call(api, 'POST', `api/v1/admin/orders/${created.id}/status`, {
    status: 'IN_REPAIR',
    version: created.version,
  });
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master, `admin/orders/${created.id}`);
  await expect(page.locator('.adm-order__next')).toHaveText(ru.admin.status.READY);
  await expect(page.getByText(a.order.otherStatus)).toBeVisible();
  await expect(page.locator('.adm-stages [aria-current="step"]')).toHaveText(a.order.stage.IN_REPAIR);
  await page.locator('.adm-order__next').click();
  await expect(page.locator('.adm-order__status .adm-chip')).toHaveText(ru.admin.status.READY);
  await api.dispose();
});

test('on a phone the prices open with the model search instead of the brand grid', async ({
  page,
  baseURL,
}) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  await openAs(page, boss, 'admin/prices');
  await expect(page.getByRole('searchbox', { name: a.prices.findModel })).toBeVisible();
  await expect(page.locator('.adm-grid__rows')).toHaveCount(0);
  await expect(page.getByText(a.prices.onDesktop)).toBeVisible();
  await expect(page.getByRole('link', { name: a.prices.tabs.sheet })).toHaveCount(0);
  // "Most repaired" models stand under the search before anything is typed.
  const catalog = (await (await page.request.get('api/v1/catalog')).json()) as {
    favorites: string[];
    models: { slug: string; name: string }[];
  };
  const first = catalog.models.find((model) => model.slug === catalog.favorites[0]);
  if (first)
    await expect(page.locator('.adm-finder a', { hasText: new RegExp(`^${first.name}$`) })).toBeVisible();
});

test('the administrator changes a price from a phone, a seller only reads it', async ({ page, baseURL }) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await signedApi(baseURL!, boss);
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name: unique('Brand') });
  const name = unique('Phone');
  const model = await call<{ id: string }>(api, 'POST', 'api/v1/admin/models', { brandId: brand.id, name });
  try {
    await openAs(page, boss, `admin/prices/models/${model.id}`);
    const service = (await page.locator('.adm-tariff__name').first().textContent()) ?? '';
    await page.getByLabel(`${service}: ${a.prices.price}`).fill('3900');
    await expect(page.locator('.adm-tariff.is-changed')).toHaveCount(1);
    const save = page.locator('.adm-savebar').getByRole('button');
    await expect(save).toHaveText(a.prices.saveCount.replace('{count}', '1'));
    await expect(save).toBeInViewport();
    await save.click();
    await expect(page.getByRole('status').filter({ hasText: a.prices.saved })).toBeVisible();

    const seller = await employee(baseURL!, ['SELLER']);
    await page.context().clearCookies();
    await openAs(page, seller, `admin/prices/models/${model.id}`);
    await expect(page.locator('.adm-tariff--read').first()).toBeVisible();
    await expect(page.locator('.adm-tariff input')).toHaveCount(0);
    await expect(page.locator('.adm-savebar')).toHaveCount(0);
  } finally {
    await hideBrand(api, brand.id);
    await api.dispose();
  }
});

test('the bar: an icon and a label at each item, Accept a cut square that keeps clear of its neighbours', async ({
  page,
  baseURL,
}) => {
  const digits = String(Date.now()).slice(-7);
  const sent = await page.request.post('api/v1/requests', {
    data: { name: 'Vera', phone: `+7 916 ${digits}`, consent: true },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin');
  await expect(bar(page).locator('.adm-bar__item svg')).toHaveCount(5);

  const accept = bar(page).getByRole('link', { name: a.menu.newOrder });
  const square = await accept.locator('.adm-bar__icon').boundingBox();
  const label = await accept.locator('.adm-bar__label').boundingBox();
  // The label stands under the square, not inside it.
  expect(label!.y).toBeGreaterThanOrEqual(square!.y + square!.height - 1);
  for (const name of [new RegExp(`^${a.menu.requests}`), new RegExp(`^${a.menu.prices}`)]) {
    const side = await bar(page).getByRole('link', { name }).boundingBox();
    const apart = side!.x + side!.width <= square!.x || square!.x + square!.width <= side!.x;
    expect(apart).toBeTruthy();
  }
  // The number of waiting requests sits on the icon of Requests.
  const requests = bar(page).getByRole('link', { name: new RegExp(`^${a.menu.requests}`) });
  const icon = await requests.locator('.adm-bar__icon').boundingBox();
  const count = await requests.locator('.adm-bar__count').boundingBox();
  expect(count!.x).toBeGreaterThan(icon!.x);
  expect(count!.y).toBeLessThan(icon!.y + icon!.height / 2);
  expect(count!.y + count!.height).toBeLessThanOrEqual(label!.y + 1);
});

test('requests on a phone: the plus by the title, a card with the main step and the rest under More', async ({
  page,
  baseURL,
}) => {
  const digits = String(Date.now()).slice(-7);
  const sent = await page.request.post('api/v1/requests', {
    data: { name: 'Gleb', phone: `+7 916 ${digits}`, consent: true },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/requests?status=NEW');

  const row = page
    .getByRole('listitem')
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();
  await expect(row.getByRole('button', { name: a.requests.makeOrder })).toBeVisible();
  await expect(row.getByRole('button', { name: a.requests.take })).toHaveCount(0);
  await expect(row.getByRole('button', { name: a.requests.history })).toHaveCount(0);
  await expect(row.getByRole('combobox')).toHaveCount(0);

  await row.getByRole('button', { name: a.requests.more }).click();
  for (const name of [a.requests.take, a.requests.visit, a.requests.cancel, a.requests.history]) {
    await expect(row.getByRole('button', { name })).toBeVisible();
  }
  await expect(row.getByRole('combobox')).toBeVisible();
  await row.getByRole('button', { name: a.requests.visit }).click();
  await expect(row.getByRole('form', { name: a.requests.visitTitle })).toBeVisible();

  await page.getByRole('link', { name: a.requests.add }).click();
  await expect(page.getByRole('heading', { name: a.requests.newTitle })).toBeVisible();
});

test('an error toast stands above the bottom bar and its raised centre button', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await page.route(/\/api\/v1\/admin\/requests\?/, (route) => route.abort());
  await openAs(page, seller, 'admin/requests');
  const toast = page.locator('.toast');
  await expect(toast).toBeVisible();
  const box = await toast.boundingBox();
  const panel = await bar(page).boundingBox();
  const centre = await bar(page).locator('.adm-bar__center .adm-bar__icon').boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(Math.min(panel!.y, centre!.y));
});

test('name suggestions on a phone: 44 px rows over the form, nothing moves, the bar does not cover them', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/orders/new');
  const device = page.getByRole('combobox', { name: a.order.device });
  const name = page.getByRole('combobox', { name: a.order.name });
  await name.focus();
  const before = (await device.boundingBox())!;
  await name.pressSequentially(names.wide);
  const options = page.getByRole('listbox', { name: a.order.name }).getByRole('option');
  await expect(options).toHaveCount(6);
  expect((await device.boundingBox())!.y).toBe(before.y);
  for (const option of await options.all()) {
    expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // The topmost element at the middle of the row is the row itself: neither the bar nor the totals cover it.
    const onTop = await option.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
    expect(onTop).toBe(true);
  }
  await options.last().tap();
  await expect(options).toHaveCount(0);
  await expect(name).not.toHaveValue(names.wide);
});
