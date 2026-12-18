import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, signIn, type Account } from '../admin/helpers';

/**
 * Admin on the stand with a dedicated test administrator (never a real one: the virtual key would stay on it).
 * Set LCD_STAND_ADMIN and LCD_STAND_PASSWORD_FILE; without them the file is skipped.
 * Everything it changes is put back: the key is deleted, the price and its repair time are restored.
 */
const a = ru.admin;
const p = a.prices;
const USER = process.env.LCD_STAND_ADMIN;
const FILE = process.env.LCD_STAND_PASSWORD_FILE;

test.skip(!USER || !FILE, 'no test administrator for the stand');
test.skip(({ browserName }) => browserName !== 'chromium', 'virtual keys exist only in Chromium');
test.skip(({ viewport }) => (viewport?.width ?? 0) < 800, 'one path is enough');
test.describe.configure({ mode: 'serial' });

const account = (): Account => ({
  username: USER!,
  password: readFileSync(FILE!, 'utf8').trim(),
  name: USER!,
});

async function headers(api: APIRequestContext): Promise<Record<string, string>> {
  const body = (await (await api.get('api/v1/auth/csrf')).json()) as { headerName: string; token: string };
  return { [body.headerName]: body.token };
}

async function fillLogin(page: Page) {
  await page.getByLabel(a.login.username).fill(account().username);
  await page.getByLabel(a.login.password, { exact: true }).fill(account().password);
  await page.getByRole('button', { name: a.login.submit, exact: true }).click();
}

test('sign-in with a password, then with a virtual key alone, then with the password again', async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });
  await page.goto('admin/security');
  await fillLogin(page);
  await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
  try {
    await page.getByRole('button', { name: a.security.add }).click();
    await expect(page.locator('.adm-list__main')).toHaveCount(1);

    // The key alone: no username, no password.
    await page.getByRole('button', { name: a.menu.logout }).click();
    await page.getByRole('button', { name: a.login.passkeyButton }).click();
    await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();

    // The password alone still works with the key saved.
    await page.getByRole('button', { name: a.menu.logout }).click();
    await fillLogin(page);
    await expect(page.getByRole('heading', { name: a.security.title })).toBeVisible();
  } finally {
    // The session is full here (or the key was never added): remove every key of the test account.
    const keys = await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/security/passkeys');
    for (const key of keys) {
      const answer = await page.request.delete(
        `api/v1/admin/security/passkeys/${encodeURIComponent(key.id)}`,
        {
          headers: await headers(page.request),
          data: { password: account().password },
        },
      );
      expect(answer.ok(), await answer.text()).toBeTruthy();
    }
  }
});

interface Sheet {
  modelId: string;
  slug: string;
  rows: {
    serviceId: string;
    serviceName: string;
    priceRub: number | null;
    fromPrice: boolean;
    durationMinutes: number | null;
    version: number | null;
  }[];
}

test('a price saved in the admin shows on the site; a second tab gets the conflict; the price is put back', async ({
  page,
}) => {
  await signIn(page.request, account());
  const catalog = await call<{ favorites: string[]; models: { id: string; slug: string }[] }>(
    page.request,
    'GET',
    'api/v1/catalog',
  );
  const model = catalog.models.find((m) => m.slug === catalog.favorites[0])!;
  const path = `api/v1/admin/models/${model.id}/tariffs`;
  const before = await call<Sheet>(page.request, 'GET', path);
  const row = before.rows.find((r) => r.priceRub != null && r.priceRub > 0)!;
  const changed = row.priceRub! + 10;
  const field = (tab: Page) => tab.getByLabel(`${row.serviceName}: ${p.price}`);

  try {
    await page.goto(`admin/prices/models/${model.id}`);
    const second = await page.context().newPage();
    await second.goto(`admin/prices/models/${model.id}`);

    await field(page).fill(String(changed));
    await page.locator('.adm-savebar').getByRole('button').click();
    await expect(page.getByRole('status').filter({ hasText: p.saved })).toBeVisible();

    await field(second).fill(String(changed + 10));
    await second.locator('.adm-savebar').getByRole('button').click();
    await expect(second.getByText(p.staleText)).toBeVisible();
    await second.close();

    const site = await call<{ services: { serviceId: string; priceRub: number | null }[] }>(
      page.request,
      'GET',
      `api/v1/models/${model.slug}/prices`,
    );
    const shown = site.services.find((s) => s.serviceId === row.serviceId)!;
    expect(shown.priceRub).toBe(changed);
  } finally {
    const now = await call<Sheet>(page.request, 'GET', path);
    const rows = now.rows.map((r) => {
      const old = before.rows.find((o) => o.serviceId === r.serviceId)!;
      return {
        serviceId: r.serviceId,
        priceRub: old.priceRub,
        fromPrice: old.fromPrice,
        durationMinutes: old.durationMinutes,
        version: r.version,
      };
    });
    await call(page.request, 'PUT', path, { rows });
    const restored = await call<Sheet>(page.request, 'GET', path);
    expect(restored.rows.map((r) => [r.priceRub, r.fromPrice, r.durationMinutes])).toEqual(
      before.rows.map((r) => [r.priceRub, r.fromPrice, r.durationMinutes]),
    );
  }
});
