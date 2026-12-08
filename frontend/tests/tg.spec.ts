import { expect, test, type Page } from '@playwright/test';
import ru from '../src/i18n/ru.json' with { type: 'json' };

const tg = ru.tg;

/** Telegram.WebApp stand-in: records the buttons so the test can press them like Telegram would. */
function sdk(startParam: string | null): string {
  return `
    (() => {
      const handlers = { back: [], main: [] };
      const state = { mainText: null, mainVisible: false, backVisible: false, colors: [] };
      const button = (kind, visibleKey) => ({
        show: () => { state[visibleKey] = true; },
        hide: () => { state[visibleKey] = false; },
        onClick: (fn) => handlers[kind].push(fn),
        offClick: (fn) => { handlers[kind] = handlers[kind].filter((h) => h !== fn); },
        setText: (text) => { state.mainText = text; },
        enable: () => {}, disable: () => {}, showProgress: () => {}, hideProgress: () => {},
      });
      window.__tg = {
        state,
        back: () => handlers.back.forEach((fn) => fn()),
        main: () => handlers.main.forEach((fn) => fn()),
      };
      window.Telegram = { WebApp: {
        initData: 'query_id=q&user=%7B%22id%22%3A5%7D&auth_date=1&hash=abc',
        initDataUnsafe: ${startParam ? `{ start_param: '${startParam}' }` : '{}'},
        ready: () => {}, expand: () => {},
        setHeaderColor: (c) => state.colors.push(c), setBackgroundColor: (c) => state.colors.push(c),
        BackButton: button('back', 'backVisible'),
        MainButton: button('main', 'mainVisible'),
        requestContact: (done) => setTimeout(() => done(true), 50),
      } };
    })();`;
}

const order = {
  number: 'Z-FOX-07',
  createdAt: '2026-12-01T10:00:00Z',
  deviceName: 'Apple iPhone 13',
  status: 'IN_REPAIR',
  statusChangedAt: '2026-12-02T10:00:00Z',
  history: [{ status: 'ACCEPTED', at: '2026-12-01T10:00:00Z' }],
  preliminaryRub: 4990,
  agreedRub: null,
  dueAt: null,
  pickup: null,
  issuedAt: null,
  warrantyDays: null,
};

function row(code: string, deviceName: string, status = 'IN_REPAIR') {
  return {
    code,
    number: `Z-${code}`,
    deviceName,
    status,
    statusChangedAt: order.statusChangedAt,
    createdAt: order.createdAt,
  };
}

interface Stubs {
  phone: string | null;
  initData: string[];
  requests: unknown[];
}

async function stub(page: Page, startParam: string | null): Promise<Stubs> {
  const seen: Stubs = { phone: null, initData: [], requests: [] };
  await page.route('https://telegram.org/js/telegram-web-app.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: sdk(startParam) }),
  );
  await page.route('**/api/v1/tg/**', (route) => {
    const request = route.request();
    seen.initData.push(request.headers()['x-telegram-init-data'] ?? '');
    const url = new URL(request.url());
    if (url.pathname.endsWith('/tg/me/phone')) {
      seen.phone = null;
      return route.fulfill({ json: { phone: null } });
    }
    if (url.pathname.endsWith('/tg/me')) return route.fulfill({ json: { phone: seen.phone } });
    if (url.pathname.endsWith('/tg/orders')) {
      const list = [row('fromQr', 'Apple iPhone 13')];
      if (seen.phone) list.push(row('byPhone', 'Samsung Galaxy A54', 'READY'));
      return route.fulfill({ json: list });
    }
    if (url.pathname.endsWith('/tg/orders/fromQr')) return route.fulfill({ json: order });
    if (url.pathname.endsWith('/tg/requests')) {
      seen.requests.push(request.postDataJSON());
      return route.fulfill({ status: 201, json: { id: 'r1', message: 'Accepted, we will call you' } });
    }
    return route.fulfill({
      status: 404,
      json: { code: 'error.not-found', message: 'not found', fields: {} },
    });
  });
  await page.route('**/api/v1/catalog', (route) =>
    route.fulfill({
      json: {
        brands: [{ id: 'a', name: 'Apple' }],
        models: [{ id: 'm13', slug: 'apple-iphone-13', name: 'iPhone 13', brandId: 'a', aliases: [] }],
        favorites: [],
      },
    }),
  );
  await page.route('**/api/v1/models/apple-iphone-13/prices', (route) =>
    route.fulfill({
      json: {
        slug: 'apple-iphone-13',
        name: 'iPhone 13',
        brand: 'Apple',
        services: [
          { serviceId: 's1', name: 'Battery', priceRub: 3990, fromPrice: true, durationMinutes: 30 },
          { serviceId: 's2', name: 'Screen', priceRub: 12990, fromPrice: false, durationMinutes: null },
        ],
      },
    }),
  );
  return seen;
}

const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __tg: { state: Record<string, unknown> } }).__tg.state);
const press = (page: Page, button: 'back' | 'main') =>
  page.evaluate((b) => (window as unknown as { __tg: Record<string, () => void> }).__tg[b](), button);

test.use({ viewport: { width: 375, height: 812 } });

test('a receipt QR code opens the order card, Back returns to My orders', async ({ page }) => {
  const seen = await stub(page, 'fromQr');
  await page.goto('tg/');
  await expect(page.getByRole('heading', { name: ru.track.status.IN_REPAIR })).toBeVisible();
  expect((await state(page)).backVisible).toBe(true);
  expect((await state(page)).colors).toContain('#ffffff');
  expect(seen.initData.every((value) => value.includes('hash=abc'))).toBe(true);

  await press(page, 'back');
  await expect(page.getByRole('heading', { name: tg.orders.title })).toBeVisible();
  await expect(page.getByRole('link', { name: /Apple iPhone 13/ })).toBeVisible();
  expect((await state(page)).backVisible).toBe(false);
});

test('sharing the phone brings the orders made on it, unlinking takes them away', async ({ page }) => {
  const seen = await stub(page, null);
  await page.goto('tg/');
  await expect(page.getByText(tg.phone.why)).toBeVisible();
  expect((await state(page)).mainText).toBe(tg.phone.share);
  await page.route('**/api/v1/tg/me', (route) => {
    seen.phone = '+79161234567';
    return route.fulfill({ json: { phone: seen.phone } });
  });
  await press(page, 'main');
  await expect(page.getByRole('link', { name: /Samsung Galaxy A54/ })).toBeVisible();
  expect((await state(page)).mainText).toBe(tg.new.open);

  await page.unroute('**/api/v1/tg/me');
  await page.getByRole('button', { name: tg.phone.unlink }).click();
  await expect(page.getByRole('link', { name: /Samsung Galaxy A54/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Apple iPhone 13/ })).toBeVisible();
});

test('a new request is sent with the main button', async ({ page }) => {
  const seen = await stub(page, null);
  seen.phone = '+79161234567';
  await page.goto('tg/new');
  await page.getByRole('combobox', { name: tg.new.model }).fill('iphone 13');
  await page.getByRole('option', { name: 'iPhone 13' }).click();
  // A "from" price reads "from 3 990 rub".
  const from = ru.common.price.from.replace('{price}', ru.track.rub.replace('{sum}', '3\u00a0990'));
  await expect(page.locator('label', { hasText: 'Battery' })).toContainText(from);
  await page.getByRole('checkbox', { name: /Battery/ }).check();
  await expect(page.getByLabel(tg.new.phone)).toHaveValue('+79161234567');
  await page.getByRole('checkbox', { name: tg.new.consent }).check();
  expect((await state(page)).mainText).toBe(tg.new.send);
  for (const field of await page.locator('input:not([type=checkbox]), textarea').all()) {
    expect(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(
      16,
    );
  }

  await press(page, 'main');
  await expect(page.getByRole('heading', { name: tg.new.doneTitle })).toBeVisible();
  expect(seen.requests).toEqual([
    {
      name: null,
      phone: '+79161234567',
      modelSlug: 'apple-iphone-13',
      serviceIds: ['s1'],
      comment: null,
      consent: true,
    },
  ]);
});
