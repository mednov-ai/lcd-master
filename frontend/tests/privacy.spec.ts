import { expect, test, type Page } from '@playwright/test';
import ru from '../src/i18n/ru.json' with { type: 'json' };
import { site, stubSite } from './home-stubs';

/** specs/privacy-policy: the policy page and the consent text of the booking form. */

const form = (page: Page) => page.locator('#book');
const consentBox = (page: Page) =>
  form(page).getByRole('checkbox', { name: new RegExp(site.form.consentAction.slice(0, 20)) });

test.describe('privacy policy', () => {
  test('the page shows the policy with a stub in place of the operator, without horizontal scroll', async ({
    page,
  }) => {
    await page.goto('privacy');
    await expect(page.getByRole('heading', { level: 1, name: site.footer.privacy })).toBeVisible();
    expect(await page.getByRole('heading', { level: 2 }).count()).toBeGreaterThan(5);
    await expect(page.locator('.legal .stub')).toHaveCount(1);
    await expect(page).toHaveTitle(ru.site.privacy.title);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByRole('link', { name: site.privacy.back }).click();
    await expect(page.getByRole('combobox', { name: site.search.label })).toBeVisible();
  });

  test('the footer leads to the policy', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await page.locator('.site-ft').getByRole('link', { name: site.footer.privacy }).click();
    await expect(page.getByRole('heading', { level: 1, name: site.footer.privacy })).toBeVisible();
  });

  test('the link at the consent opens the policy in a new tab and the form keeps what was typed', async ({
    page,
    context,
  }) => {
    await stubSite(page);
    await page.goto('./');
    const phone = form(page).getByLabel(site.form.phone);
    await phone.fill('+7 916 123-45-67');
    const opened = context.waitForEvent('page');
    await form(page).getByRole('link', { name: site.form.consentLink }).click();
    const policy = await opened;
    await expect(policy).toHaveURL(/\/privacy$/);
    await expect(phone).toHaveValue('+7 916 123-45-67');
    await expect(consentBox(page)).not.toBeChecked();
  });

  test('without the consent the request does not go', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    await form(page).getByLabel(site.form.phone).fill('+7 916 123-45-67');
    await form(page).getByRole('button', { name: site.form.send }).click();
    await expect(form(page).getByText(site.form.consentRequired)).toBeVisible();
    expect(stubs.requests).toEqual([]);
    await expect(form(page).getByText(/\u0443\u0442\u043e\u0447\u043d\u0438\u0442\u044c/)).toHaveCount(0);
  });
});
