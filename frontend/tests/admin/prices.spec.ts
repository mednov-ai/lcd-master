import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { admin, call, employee, openAs, signIn, unique, type Account } from './helpers';

const p = ru.admin.prices;
const rub = (sum: number) => ru.track.rub.replace('{sum}', new Intl.NumberFormat('ru-RU').format(sum));

interface Created {
  brandId: string;
  modelId: string;
  slug: string;
  name: string;
}

async function adminApi(baseURL: string, account: Account): Promise<APIRequestContext> {
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, account);
  return api;
}

/** A brand of its own with one model, so tests never touch the seeded catalog. */
async function brandWithModel(api: APIRequestContext): Promise<Created> {
  const brandName = unique('Brand');
  created.push(brandName);
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name: brandName });
  const name = unique('Phone');
  const model = await call<{ id: string; slug: string }>(api, 'POST', 'api/v1/admin/models', {
    brandId: brand.id,
    name,
  });
  return { brandId: brand.id, modelId: model.id, slug: model.slug, name };
}

interface Named {
  id: string;
  name: string;
  sort: number;
  version: number;
}

/**
 * Hides a test brand and its models: models cannot be deleted, and hidden ones never reach the site,
 * so the local catalog keeps looking like the real one after the run.
 */
async function hideBrand(api: APIRequestContext, brandId: string): Promise<void> {
  const models = await call<(Named & { brandId: string; aliases: string[] })[]>(
    api,
    'GET',
    `api/v1/admin/models?brandId=${brandId}`,
  );
  for (const m of models) {
    await call(api, 'PUT', `api/v1/admin/models/${m.id}`, { ...m, visible: false });
  }
  const brands = await call<Named[]>(api, 'GET', 'api/v1/admin/brands');
  const brand = brands.find((b) => b.id === brandId)!;
  await call(api, 'PUT', `api/v1/admin/brands/${brandId}`, { ...brand, visible: false });
}

/** Names of the brands the current test created; hidden after it, also when it fails. */
const created: string[] = [];

test.afterEach(async ({ baseURL }) => {
  if (created.length === 0) return;
  const api = await adminApi(baseURL!, admin());
  const brands = await call<Named[]>(api, 'GET', 'api/v1/admin/brands');
  for (const name of created.splice(0)) {
    const brand = brands.find((b) => b.name === name);
    if (brand) await hideBrand(api, brand.id);
  }
  await api.dispose();
});

const priceField = (page: Page, service: string) => page.getByLabel(`${service}: ${p.price}`);

test.describe('prices section', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 800, 'one path is enough');

  test('a model added with a search name is found by it on the site; a repeated brand is refused', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    await openAs(page, boss, 'admin/prices?view=models');
    const brandName = unique('Brand');
    created.push(brandName);
    const brandForm = page.locator('details', { hasText: p.addBrand });
    await brandForm.locator('summary').click();
    await brandForm.getByLabel(p.name).fill(brandName);
    await brandForm.getByRole('button', { name: p.addBrand }).click();
    await page.getByRole('link', { name: brandName }).click();
    await expect(page.getByRole('heading', { name: p.models.replace('{brand}', brandName) })).toBeVisible();

    const modelName = unique('Phone');
    const alias = unique('zz').replace('-', '');
    const modelForm = page.locator('details', { hasText: p.addModel });
    await modelForm.locator('summary').click();
    await modelForm.getByLabel(p.name).fill(modelName);
    await modelForm.getByLabel(p.aliases).fill(alias);
    await modelForm.getByRole('button', { name: p.addModel }).click();
    await expect(page.getByRole('link', { name: modelName, exact: true })).toBeVisible();

    await brandForm.getByLabel(p.name).fill(brandName.toLowerCase());
    await brandForm.getByRole('button', { name: p.addBrand }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.getByRole('link', { name: brandName, exact: true })).toHaveCount(1);

    await page.goto('./');
    await page.getByRole('combobox', { name: ru.site.search.label }).fill(alias);
    await expect(page.getByRole('option', { name: new RegExp(modelName) })).toBeVisible();
  });

  test('a saved price and a time in hours show on the site; bad input is refused at the field', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await adminApi(baseURL!, boss);
    const model = await brandWithModel(api);
    await openAs(page, boss, `admin/prices/models/${model.modelId}`);
    const first = page.locator('.adm-tariff__name').first();
    const service = (await first.textContent()) ?? '';

    await priceField(page, service).fill('abc');
    await expect(page.getByText(p.priceBad)).toBeVisible();
    await expect(page.locator('.adm-savebar').getByRole('button')).toBeDisabled();

    // "From" alone is refused at the price: it needs a price.
    const from = page.getByLabel(`${service}: ${p.fromLabel}`);
    await priceField(page, service).fill('');
    await from.check();
    await expect(page.getByText(p.fromWithoutPrice)).toBeVisible();
    await expect(page.locator('.adm-savebar').getByRole('button')).toBeDisabled();

    await priceField(page, service).fill('4 990');
    const time = page.getByLabel(`${service}: ${p.duration}`);
    await time.fill('0');
    await expect(page.getByText(p.durationBad)).toBeVisible();
    await expect(page.locator('.adm-savebar').getByRole('button')).toBeDisabled();
    await time.fill('0,5');
    await page.locator('.adm-savebar').getByRole('button').click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await expect(priceField(page, service)).toHaveValue('4990');
    await expect(time).toHaveValue('0,5');

    await page.goto(`./?model=${model.slug}`);
    const row = page.getByRole('checkbox', { name: new RegExp(`^${service},`) });
    await expect(row).toContainText(ru.common.price.from.replace('{price}', rub(4990)));
    // "30 min" (in Russian).
    await expect(row).toContainText('30 \u043c\u0438\u043d');
    await api.dispose();
  });

  test('a save after a change in another tab is refused and keeps the other change', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await adminApi(baseURL!, boss);
    const model = await brandWithModel(api);
    const path = `admin/prices/models/${model.modelId}`;
    await openAs(page, boss, path);
    const second = await page.context().newPage();
    await second.goto(path);
    const service = (await page.locator('.adm-tariff__name').first().textContent()) ?? '';

    await priceField(page, service).fill('1000');
    await page.locator('.adm-savebar').getByRole('button').click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();

    await priceField(second, service).fill('2000');
    await second.locator('.adm-savebar').getByRole('button').click();
    await expect(second.getByText(p.staleText)).toBeVisible();
    await second.getByRole('button', { name: p.refresh }).click();
    await expect(priceField(second, service)).toHaveValue('1000');
    await second.close();
    await api.dispose();
  });

  test('"most repaired": order on the site follows the setting, the 13th model is refused', async ({
    page,
    baseURL,
  }) => {
    const boss = await employee(baseURL!, ['ADMIN']);
    const api = await adminApi(baseURL!, boss);
    const before = await call<{ modelId: string }[]>(api, 'GET', 'api/v1/admin/favorites');
    const model = await brandWithModel(api);
    try {
      await openAs(page, boss, 'admin/prices/favorites');
      await page.getByLabel(p.favSearch).fill(model.name);
      await page.getByRole('option').getByRole('button').first().click();
      const up = page.getByRole('button', { name: `${p.favUp}: ${model.name}` });
      while (await up.isEnabled()) await up.click();
      await page.getByRole('button', { name: p.favSave }).click();
      await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();

      await page.goto('./');
      const popular = page.locator('.quick').first().getByRole('button');
      await expect(popular.nth(1)).toHaveText(model.name);

      const catalog = await call<{ models: { id: string }[] }>(api, 'GET', 'api/v1/catalog');
      const others = catalog.models.filter((m) => m.id !== model.modelId);
      const twelve = others.slice(0, 12).map((m) => m.id);
      await call(api, 'PUT', 'api/v1/admin/favorites', { modelIds: twelve });
      await page.goto('admin/prices/favorites');
      await page.getByLabel(p.favSearch).fill(model.name);
      await page.getByRole('option').getByRole('button').first().click();
      await expect(page.getByRole('alert').filter({ hasText: p.favLimit })).toBeVisible();
    } finally {
      await call(api, 'PUT', 'api/v1/admin/favorites', { modelIds: before.map((f) => f.modelId) });
      await api.dispose();
    }
  });
});

test('a service symptom is saved, a repeated one is refused at the field, a cleared one is gone', async ({
  page,
  baseURL,
}) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await adminApi(baseURL!, boss);
  const first = unique('Svc');
  const second = unique('Svc');
  // Symptoms are at most 24 characters: "Sym-" and the unique tail fit.
  const symptom = unique('Sym').slice(0, 24);
  try {
    await openAs(page, boss, 'admin/prices/services');
    const adder = page.locator('details', { hasText: p.addService });
    await adder.locator('summary').click();
    await adder.getByLabel(p.name).fill(first);
    await adder.getByLabel(p.symptom).fill(symptom);
    await adder.getByRole('button', { name: p.addService }).click();
    const row = page.locator('.adm-list__row', { hasText: first });
    await expect(row.locator('.adm-chip', { hasText: symptom })).toBeVisible();

    await adder.getByLabel(p.name).fill(second);
    await adder.getByLabel(p.symptom).fill(symptom.toUpperCase());
    await adder.getByRole('button', { name: p.addService }).click();
    await expect(adder.locator('.field--error').getByLabel(p.symptom)).toBeVisible();

    await row.getByRole('button', { name: `${p.edit}: ${first}` }).click();
    await row.getByLabel(p.symptom).fill('');
    await row.getByRole('button', { name: p.save }).click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await expect(page.locator('.adm-list__row', { hasText: first }).locator('.adm-chip')).toHaveCount(0);
  } finally {
    const services = await call<Named[]>(api, 'GET', 'api/v1/admin/services');
    for (const s of services.filter((x) => x.name === first || x.name === second)) {
      await call(api, 'DELETE', `api/v1/admin/services/${s.id}`);
    }
    await api.dispose();
  }
});

test('a seller sees the prices but cannot change them; the table fits a phone', async ({ page, baseURL }) => {
  const seller = await employee(baseURL!, ['SELLER']);
  const catalog = (await (await page.request.get('api/v1/catalog')).json()) as { models: { id: string }[] };
  await openAs(page, seller, 'admin/prices');
  await expect(page.getByText(p.readOnly)).toBeVisible();
  await expect(page.locator('details', { hasText: p.addBrand })).toHaveCount(0);

  await page.goto(`admin/prices/models/${catalog.models[0].id}`);
  // On a phone a seller reads plain rows (specs/admin-mobile), on a computer the inputs are disabled.
  const narrow = (page.viewportSize()?.width ?? 0) <= 640;
  if (narrow) await expect(page.locator('.adm-tariff--read').first()).toBeVisible();
  else await expect(page.locator('.adm-tariff__price').first()).toBeDisabled();
  await expect(page.locator('.adm-savebar').getByRole('button')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a "one of" group is saved for two services and offered to the next one', async ({ page, baseURL }) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  const api = await adminApi(baseURL!, boss);
  const first = unique('Svc');
  const second = unique('Svc');
  // Groups are at most 24 characters: "Grp-" and the unique tail fit.
  const group = unique('Grp').slice(0, 24);
  const chip = p.choiceGroupChip.replace('{group}', group);
  try {
    await openAs(page, boss, 'admin/prices/services');
    const adder = page.locator('details', { hasText: p.addService });
    await adder.locator('summary').click();
    await adder.getByLabel(p.name).fill(first);
    await adder.getByLabel(p.choiceGroup).fill(group);
    await adder.getByRole('button', { name: p.addService }).click();
    await expect(page.locator('.adm-list__row', { hasText: first }).getByText(chip)).toBeVisible();

    // The group that exists is a suggestion; another case of it takes the existing spelling.
    await expect(adder.locator('datalist option[value="' + group + '"]')).toHaveCount(1);
    await adder.getByLabel(p.name).fill(second);
    await adder.getByLabel(p.choiceGroup).fill(group.toUpperCase());
    await adder.getByRole('button', { name: p.addService }).click();
    await expect(page.locator('.adm-list__row', { hasText: second }).getByText(chip)).toBeVisible();

    await page.reload();
    await expect(page.locator('.adm-list__row', { hasText: first }).getByText(chip)).toBeVisible();
    await expect(page.locator('.adm-list__row', { hasText: second }).getByText(chip)).toBeVisible();

    const row = page.locator('.adm-list__row', { hasText: first });
    await row.getByRole('button', { name: `${p.edit}: ${first}` }).click();
    await row.getByLabel(p.choiceGroup).fill('');
    await row.getByRole('button', { name: p.save }).click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();
    await expect(page.locator('.adm-list__row', { hasText: first }).getByText(chip)).toHaveCount(0);
  } finally {
    const services = await call<Named[]>(api, 'GET', 'api/v1/admin/services');
    for (const s of services.filter((x) => x.name === first || x.name === second)) {
      await call(api, 'DELETE', `api/v1/admin/services/${s.id}`);
    }
    await api.dispose();
  }
});
