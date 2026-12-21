import { expect, test, type Page } from '@playwright/test';
import { fromRub, site, stubSite, SYMPTOM } from './home-stubs';

/**
 * Services of one "one of" group exclude each other (exclusive-service-groups): in the stub the two screen
 * repairs of iPhone 11, "Screen" (from 3 890) and "Glass" (from 3 390), share a group.
 */
const service = (page: Page, name: string) => page.getByRole('checkbox', { name: new RegExp(`^${name},`) });
const note = (page: Page) => page.locator('.total__one-of');
const count = (n: number) => site.panel.services[n === 1 ? 'one' : 'few'].replace('{n}', String(n));

test.describe('"one of" services', () => {
  test.beforeEach(async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-11');
  });

  test('the second service of a group unticks the first, the total is its price', async ({ page }) => {
    await service(page, 'Screen').click();
    await expect(page.locator('.total b')).toHaveText(fromRub(3890));
    await service(page, 'Glass').click();
    await expect(service(page, 'Glass')).toHaveAttribute('aria-checked', 'true');
    await expect(service(page, 'Screen')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('.total span')).toHaveText(count(1));
    await expect(page.locator('.total b')).toHaveText(fromRub(3390));
    await expect(note(page)).toContainText('Screen');
    await expect(note(page)).toContainText('Glass');
  });

  test('a symptom follows the same rule', async ({ page }) => {
    await service(page, 'Glass').click();
    await page.getByRole('button', { name: SYMPTOM.screen }).click();
    await expect(service(page, 'Screen')).toHaveAttribute('aria-checked', 'true');
    await expect(service(page, 'Glass')).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('button', { name: SYMPTOM.screen })).toHaveAttribute('aria-pressed', 'true');
  });

  test('a service without a group is ticked together and has no note', async ({ page }) => {
    await service(page, 'Battery').click();
    await expect(note(page)).toHaveCount(0);
    await service(page, 'Screen').click();
    await expect(service(page, 'Battery')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('.total span')).toHaveText(count(2));
    await expect(page.locator('.total b')).toHaveText(fromRub(3890 + 3290));
    await expect(note(page)).toHaveCount(1);
  });

  test('the form, the message to the master and the reminder name the service ticked last', async ({
    page,
  }) => {
    await service(page, 'Screen').click();
    await service(page, 'Glass').click();

    await page.getByRole('button', { name: new RegExp(site.contactMaster.open) }).click();
    const sheet = page.getByRole('dialog');
    const href = await sheet
      .getByRole('link', { name: new RegExp(site.contactMaster.whatsapp) })
      .getAttribute('href');
    const text = new URL(href ?? '').searchParams.get('text') ?? '';
    expect(text).toContain('Glass');
    expect(text).not.toContain('Screen');
    await page.keyboard.press('Escape');

    await page.locator('#where').scrollIntoViewIfNeeded();
    const nudge = page.getByRole('region', { name: site.nudge.label });
    await expect(nudge).toHaveClass(/is-shown/);
    await expect(nudge).toContainText(fromRub(3390));

    await page.locator('#book').scrollIntoViewIfNeeded();
    await expect(page.locator('.book__picked')).toContainText('Glass');
    await expect(page.locator('.book__picked')).not.toContainText('Screen');
  });
});
