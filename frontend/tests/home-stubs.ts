import type { Page, Route } from '@playwright/test';
import ru from '../src/i18n/ru.json' with { type: 'json' };

export const site = ru.site;

/** "4 500 rub" as the page writes it. */
export const rub = (sum: number) => ru.track.rub.replace('{sum}', new Intl.NumberFormat('ru-RU').format(sum));

/** "from 4 500 rub": the least price, exact after diagnostics. */
export const fromRub = (sum: number) => ru.common.price.from.replace('{price}', rub(sum));

const brands = [
  { id: 'apple', name: 'Apple' },
  { id: 'samsung', name: 'Samsung' },
  { id: 'xiaomi', name: 'Xiaomi' },
];

/** The one model that is not a phone: its prices come with the WATCH device type. */
export const WATCH_SLUG = 'apple-apple-watch';

const model = (slug: string, name: string, brandId: string) => ({
  id: slug,
  slug,
  name,
  brandId,
  aliases: [],
});

export const catalog = {
  brands,
  models: [
    model('apple-iphone-11', 'iPhone 11', 'apple'),
    model('apple-iphone-13', 'iPhone 13', 'apple'),
    model('apple-iphone-13-pro', 'iPhone 13 Pro', 'apple'),
    model('apple-iphone-13-pro-max', 'iPhone 13 Pro Max', 'apple'),
    model('samsung-galaxy-a55', 'Galaxy A55', 'samsung'),
    model('xiaomi-redmi-note-13', 'Redmi Note 13', 'xiaomi'),
    model(WATCH_SLUG, 'Apple Watch', 'apple'),
  ],
  favorites: ['samsung-galaxy-a55', 'apple-iphone-13'],
  /** Russian spellings of the Latin words, as the server keeps them (written as escapes: no Cyrillic in code). */
  spellings: {
    apple: ['\u044d\u043f\u043b'],
    iphone: ['\u0430\u0439\u0444\u043e\u043d', '\u0438\u0444\u043e\u043d'],
    pro: ['\u043f\u0440\u043e'],
    max: ['\u043c\u0430\u043a\u0441'],
    samsung: ['\u0441\u0430\u043c\u0441\u0443\u043d\u0433'],
    galaxy: ['\u0433\u0430\u043b\u0430\u043a\u0441\u0438', '\u0433\u044d\u043b\u0430\u043a\u0441\u0438'],
    xiaomi: [
      '\u0441\u044f\u043e\u043c\u0438',
      '\u0448\u0430\u043e\u043c\u0438',
      '\u043a\u0441\u0438\u043e\u043c\u0438',
    ],
    redmi: ['\u0440\u0435\u0434\u043c\u0438'],
    note: ['\u043d\u043e\u0443\u0442', '\u043d\u043e\u0442'],
  },
};

const service = (
  serviceId: string,
  name: string,
  priceRub: number | null,
  durationMinutes: number | null = null,
  fromPrice = false,
  symptom: string | null = null,
  choiceGroup: string | null = null,
) => ({
  serviceId,
  name,
  priceRub,
  fromPrice,
  durationMinutes,
  symptom,
  choiceGroup,
});

/** The "one of" group of the two screen repairs of iPhone 11: the visitor needs one of them. */
export const SCREEN_GROUP = 'Screen';

/** Symptoms of the "What happened?" buttons, as the admin sets them on services. */
export const SYMPTOM = { screen: 'Broken screen', port: 'Not charging', water: 'Got wet' };

/** iPhone 11 as in the old site price list: 12 services with a price and 8 "on request". */
function manyServices() {
  const list = [
    service('screen', 'Screen', 3890, 60, true, SYMPTOM.screen, SCREEN_GROUP),
    service('glass', 'Glass', 3390, null, true, null, SCREEN_GROUP),
    service('battery', 'Battery', 3290),
    service('port', 'Port', 2490, null, false, SYMPTOM.port),
  ];
  for (let i = 5; i <= 12; i++) list.push(service(`extra-${i}`, `Extra ${i}`, 1000 + i));
  list.push(service('water', 'Water', null, null, false, SYMPTOM.water));
  for (let i = 14; i <= 20; i++) list.push(service(`ask-${i}`, `Ask ${i}`, null));
  return list;
}

export function prices(slug: string) {
  const found = catalog.models.find((m) => m.slug === slug);
  return {
    slug,
    name: found?.name ?? slug,
    brand: brands.find((b) => b.id === found?.brandId)?.name ?? '',
    deviceType: slug === WATCH_SLUG ? 'WATCH' : 'PHONE',
    services:
      slug === 'apple-iphone-11'
        ? manyServices()
        : [
            service('screen', 'Screen', 3000, 90, false, SYMPTOM.screen),
            // Galaxy A55 has a "from" price, as most prices of the old site.
            service('battery', 'Battery', 1500, 30, slug === 'samsung-galaxy-a55'),
            service('glass', 'Back glass', null),
          ],
  };
}

export const reviews = {
  sources: [
    {
      orgId: '7858604854',
      rating: 5,
      reviewsCount: 349,
      ratingsCount: 389,
      url: 'https://yandex.ru/maps/org/a',
      updatedAt: null,
    },
    {
      orgId: '160362000865',
      rating: 5,
      reviewsCount: 115,
      ratingsCount: 127,
      url: 'https://yandex.ru/maps/org/b',
      updatedAt: null,
    },
  ],
  reviews: [
    {
      id: 'r1',
      orgId: '7858604854',
      author: 'Yuri M.',
      date: '2026-11-19',
      text: 'Changed the glass in four hours.',
    },
    {
      id: 'r2',
      orgId: '160362000865',
      author: 'Anna',
      date: '2026-07-30',
      text: 'Picked a charger quickly.',
    },
  ],
};

export interface Stubs {
  requests: unknown[];
  /** Answer of POST /requests: status and body. */
  requestAnswer: { status: number; json: unknown };
  /** Delay of the prices answer, ms. */
  pricesDelay: number;
  mapsKey: string | null;
  /** Slugs of "most repaired"; the default is the catalog's list. */
  favorites: string[];
  /** Prices answer 500. */
  pricesFail: boolean;
}

const ok = (route: Route, json: unknown) => route.fulfill({ json });

/** The preview build has no backend: every API answer of the public page comes from here. */
export async function stubSite(page: Page, options: Partial<Stubs> = {}): Promise<Stubs> {
  const stubs: Stubs = {
    requests: [],
    requestAnswer: { status: 201, json: { id: 'req-1', message: 'Accepted' } },
    pricesDelay: 0,
    mapsKey: null,
    favorites: catalog.favorites,
    pricesFail: false,
    ...options,
  };
  await page.route('**/api/v1/catalog', (route) => ok(route, { ...catalog, favorites: stubs.favorites }));
  await page.route('**/api/v1/reviews', (route) => ok(route, reviews));
  await page.route('**/api/v1/site-config', (route) =>
    ok(route, { yandexMapsKey: stubs.mapsKey, telegramBot: null, publicUrl: null }),
  );
  await page.route('**/api/v1/models/*/prices', async (route) => {
    const slug = new URL(route.request().url()).pathname.split('/').at(-2) ?? '';
    if (stubs.pricesDelay > 0) await new Promise((done) => setTimeout(done, stubs.pricesDelay));
    if (stubs.pricesFail)
      return route.fulfill({ status: 500, json: { code: 'error.internal', message: 'Failure', fields: {} } });
    await ok(route, prices(slug));
  });
  await page.route('**/api/v1/requests', (route) => {
    stubs.requests.push(route.request().postDataJSON());
    return route.fulfill(stubs.requestAnswer);
  });
  // The map widget and fonts are outside the test: answer them empty and fast.
  await page.route('https://yandex.ru/map-widget/**', (route) => route.fulfill({ body: '<html></html>' }));
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ body: '' }));
  return stubs;
}

/** Math.random() always returns [value]: the example model of the home page becomes predictable. */
export async function fixRandom(page: Page, value: number): Promise<void> {
  await page.addInitScript((v) => {
    Math.random = () => v;
  }, value);
}
