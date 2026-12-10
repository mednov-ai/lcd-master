import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { admin, call, employee, openAs, unique } from './helpers';

const s = ru.admin.prices.search;

interface Word {
  id: string;
  word: string;
  spellings: string[];
  edited: boolean;
  version: number;
}

/** A brand with a made-up Latin word of its own, so the test never touches the words of the seeded catalog. */
async function brandWord(api: APIRequestContext): Promise<{ brandId: string; word: string }> {
  const word = `zq${Date.now().toString(36).replace(/\d/g, '')}`;
  const brand = await call<{ id: string }>(api, 'POST', 'api/v1/admin/brands', { name: unique(word) });
  await call(api, 'POST', 'api/v1/admin/models', { brandId: brand.id, name: 'X 1', visible: false });
  return { brandId: brand.id, word };
}

/** The test brand is hidden after the run: brands with models cannot be deleted. */
async function hideBrand(api: APIRequestContext, brandId: string) {
  const brands = await call<{ id: string; name: string; sort: number; version: number }[]>(
    api,
    'GET',
    'api/v1/admin/brands',
  );
  const brand = brands.find((b) => b.id === brandId)!;
  await call(api, 'PUT', `api/v1/admin/brands/${brandId}`, { ...brand, visible: false });
}

const wordRow = (page: Page, word: string) =>
  page.locator('.adm-word').filter({ has: page.locator('.adm-word__latin', { hasText: new RegExp(`^${word}$`) }) });

test('an administrator edits spellings, sees errors at the field and brings the automatic ones back', async ({
  page,
}) => {
  await openAs(page, admin(), 'admin/prices/search');
  const { brandId, word } = await brandWord(page.request);
  try {
    await page.reload();
    await page.getByLabel(s.filter).fill(word);
    const row = wordRow(page, word);
    await expect(row).toHaveCount(1);
    const automatic = (await row.locator('.adm-word__spellings').textContent()) ?? '';
    expect(automatic).not.toBe('');

    await row.getByRole('button', { name: `${ru.admin.prices.edit}: ${word}` }).click();
    const field = row.getByLabel(s.spellings);
    await field.fill('nafing');
    await row.getByRole('button', { name: ru.admin.prices.save }).click();
    await expect(row.locator('.field--error')).toBeVisible();

    const typed = '\u0437\u0438\u043a\u0443; \u0437\u044b\u043a\u0443';
    await field.fill(typed);
    await row.getByRole('button', { name: ru.admin.prices.save }).click();
    await expect(row.locator('.adm-word__spellings')).toHaveText(typed);
    await expect(row.getByText(s.edited)).toBeVisible();

    const site = await call<{ spellings: Record<string, string[]> }>(page.request, 'GET', 'api/v1/catalog');
    expect(site.spellings[word]).toEqual(typed.split('; '));

    await row.getByRole('button', { name: `${ru.admin.prices.edit}: ${word}` }).click();
    await row.getByRole('button', { name: s.reset }).click();
    await expect(row.locator('.adm-word__spellings')).toHaveText(automatic);
    await expect(row.getByText(s.edited)).toHaveCount(0);
  } finally {
    await hideBrand(page.request, brandId);
  }
});

test('a master sees the words without editing', async ({ page, baseURL }) => {
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master, 'admin/prices/search');
  const words = await call<Word[]>(page.request, 'GET', 'api/v1/admin/search-words');
  expect(words.length).toBeGreaterThan(0);
  await expect(page.locator('.adm-word').first()).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${ru.admin.prices.edit}`) })).toHaveCount(0);
});
