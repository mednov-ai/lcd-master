import { expect, test, type Page } from '@playwright/test';
import ru from '../src/i18n/ru.json' with { type: 'json' };

const track = ru.track;

const order = {
  number: 'Z-FOX-07',
  createdAt: '2026-12-01T10:00:00Z',
  deviceName: 'Apple iPhone 13 Pro Max',
  status: 'READY',
  statusChangedAt: '2026-12-03T10:00:00Z',
  history: [
    { status: 'ACCEPTED', at: '2026-12-01T10:00:00Z' },
    { status: 'DIAGNOSTICS', at: '2026-12-01T12:00:00Z' },
    { status: 'READY', at: '2026-12-03T10:00:00Z' },
  ],
  preliminaryRub: 12990,
  preliminaryFrom: true,
  agreedRub: null,
  dueAt: '2026-12-04T10:00:00Z',
  pickup: { name: 'Sovkhoznaya 18', address: 'Khimki, Levoberezhny', phone: '+79636564312' },
};

/** The preview build has no backend: the API answers come from these stubs. */
async function stubApi(page: Page, bot: string | null) {
  await page.route('**/api/v1/site-config', (route) =>
    route.fulfill({ json: { yandexMapsKey: null, telegramBot: bot } }),
  );
  await page.route('**/api/v1/track/**', (route) => {
    if (route.request().url().endsWith('/known-code')) return route.fulfill({ json: order });
    return route.fulfill({
      status: 404,
      json: { code: 'order.not-found', message: 'not found', fields: {} },
    });
  });
}

test.describe('order tracking page', () => {
  test('shows a ready order without horizontal scroll', async ({ page }) => {
    await stubApi(page, 'lcd_master_bot');
    await page.goto('o/known-code');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(track.status.READY);
    await expect(page.getByText('Sovkhoznaya 18')).toBeVisible();
    // The preliminary sum of a "from" price reads "from".
    const from = ru.common.price.from.replace('{price}', track.rub.replace('{sum}', '12\u00a0990'));
    await expect(page.getByText(from)).toBeVisible();
    const telegram = page.getByRole('link', { name: track.telegram });
    await expect(telegram).toHaveAttribute('href', 'https://t.me/lcd_master_bot?startapp=known-code');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('an unknown code says the order is not found, without Telegram', async ({ page }) => {
    await stubApi(page, null);
    await page.goto('o/unknown-code');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(track.notFoundTitle);
    await expect(page.getByRole('link', { name: track.telegram })).toHaveCount(0);
  });

  test('no Telegram button when the bot is not set', async ({ page }) => {
    await stubApi(page, null);
    await page.goto('o/known-code');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(track.status.READY);
    await expect(page.getByRole('link', { name: track.telegram })).toHaveCount(0);
  });
});
