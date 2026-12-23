import { expect, test, type Browser, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import names from '../../src/admin/names/names.fixture.json' with { type: 'json' };
import { employee, openAs, type Account } from './helpers';

const a = ru.admin;

async function pageFor(browser: Browser, baseURL: string, account: Account, path: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await openAs(page, account, path);
  return page;
}

function status(page: Page) {
  return page.locator('.adm-order__head .adm-chip');
}

/** Seller takes an iPhone 13 with one catalog work; returns the order number. */
async function accept(page: Page): Promise<string> {
  await page.goto('admin/orders/new');
  await page.getByLabel(a.order.phone).fill('+7 916 555-12-34');
  await page.getByLabel(a.order.name).fill('Petr');
  await page.getByRole('combobox', { name: a.order.device }).fill('iphone 13');
  await page.getByRole('option', { name: 'iPhone 13', exact: true }).click();
  const services = page.getByRole('group', { name: a.order.services });
  await services.getByRole('checkbox').nth(1).check();
  await page.getByLabel(a.order.problem).fill('screen is broken');
  await page.getByRole('button', { name: a.order.create }).click();
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText(/-\d{2}$/);
  return (await heading.textContent()) ?? '';
}

test('the accept form fits a phone: 16 px text, 44 px targets', async ({ page, baseURL }, info) => {
  test.skip(info.project.name !== 'mobile', 'phone layout');
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/orders/new');
  await expect(page.getByLabel(a.order.phone)).toBeVisible();
  for (const field of await page.locator('.adm-form input, .adm-form textarea, .adm-form select').all()) {
    if (!(await field.isVisible()) || (await field.getAttribute('type')) === 'checkbox') continue;
    const size = await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
    // The phone input sits in its framed box, and a tap anywhere in the box focuses it: the box is the target.
    const phone = await field.evaluate((el) => el.classList.contains('phone__input'));
    const target = phone ? field.locator('xpath=ancestor::div[contains(@class, "phone")][1]') : field;
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scroll).toBeLessThanOrEqual(375);
  await accept(page);
  // On a phone the history is folded under its own line (specs/admin-mobile).
  await page.locator('summary', { hasText: a.order.historyTitle }).click();
  await expect(page.locator('details[open]', { hasText: a.order.historyTitle })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('the customer phone is typed in the mask and a returning customer shows up after the 10th digit', async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one path is enough');
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/orders/new');
  await accept(page);
  await page.goto('admin/orders/new');
  const phone = page.getByLabel(a.order.phone);
  await phone.click();
  await page.keyboard.type('8916x5551234');
  await expect(phone).toHaveValue('(916) 555-12-34');
  await expect(page.getByText(a.order.returning.split(':')[0])).toBeVisible();
});

test('the customer name is completed from the list and saved in the order', async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one path is enough');
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/orders/new');
  await page.getByLabel(a.order.phone).fill(`916${String(Date.now()).slice(-7)}`);
  const name = page.getByRole('combobox', { name: a.order.name });
  await name.pressSequentially(names.prefix);
  await page.getByRole('option', { name: names.found, exact: true }).click();
  await expect(name).toHaveValue(names.found);
  await expect(name).toBeFocused();
  await page.getByRole('combobox', { name: a.order.device }).fill('Test phone');
  await page.getByLabel(a.order.problem).fill('screen is broken');
  const saved = page.waitForResponse(
    (answer) => answer.url().endsWith('/api/v1/admin/orders') && answer.request().method() === 'POST',
  );
  await page.getByRole('button', { name: a.order.create }).click();
  const order = (await (await saved).json()) as { customer: { name: string } };
  expect(order.customer.name).toBe(names.found);
  await expect(page.getByText(names.found).first()).toBeVisible();
});

test('an order goes from Accepted to Issued with a seller and a master', async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one full path is enough');
  const seller = await employee(baseURL!, ['SELLER']);
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, seller);
  const number = await accept(page);
  const orderUrl = page.url();

  const bench = await pageFor(browser, baseURL!, master, orderUrl);
  await bench.getByRole('button', { name: a.order.take }).click();
  // The name alone proves nothing (the header shows the signed-in employee); the card is updated when "take" is gone.
  await expect(bench.getByRole('button', { name: a.order.take })).toHaveCount(0);
  await expect(bench.locator('.adm-master')).toContainText(master.name);
  await bench
    .getByRole('group', { name: a.order.moveTo })
    .getByRole('button', { name: a.status.DIAGNOSTICS })
    .click();
  await expect(status(bench)).toHaveText(a.status.DIAGNOSTICS);
  await bench.getByLabel(a.order.workName).fill('Board repair');
  await bench.getByLabel(a.order.workPrice).fill('3000');
  await bench.getByRole('button', { name: a.order.add, exact: true }).click();
  await expect(status(bench)).toHaveText(a.status.AWAITING_APPROVAL);

  await page.goto('admin');
  await page.getByLabel(a.orders.status).selectOption('AWAITING_APPROVAL');
  await page.getByLabel(a.orders.search).fill(number);
  await page.getByRole('button', { name: a.orders.find }).click();
  await page.getByRole('link', { name: new RegExp(number) }).click();
  await page.getByRole('button', { name: new RegExp(`^${a.order.agree.split('{')[0]}`) }).click();
  await expect(page.getByText(a.order.agreed, { exact: true })).toBeVisible();

  await bench.reload();
  await bench
    .getByRole('group', { name: a.order.moveTo })
    .getByRole('button', { name: a.status.READY })
    .click();
  await expect(status(bench)).toHaveText(a.status.READY);

  await page.reload();
  await page.getByLabel(a.order.warranty).fill('90');
  await page.getByRole('button', { name: a.order.issueButton }).click();
  await expect(status(page)).toHaveText(a.status.ISSUED);
  await expect(page.getByRole('button', { name: a.order.issueButton })).toHaveCount(0);
});

test('a version conflict keeps what was typed and saves after a refresh', async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'two windows');
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller);
  await accept(page);
  const second = await pageFor(browser, baseURL!, seller, page.url());

  await page.getByLabel(a.order.diagnosis).fill('battery is swollen');
  await second.getByLabel(a.order.diagnosis).fill('checked by the second tab');
  await second.getByRole('button', { name: a.order.save }).first().click();
  await expect(second.getByLabel(a.order.diagnosis)).toHaveValue('checked by the second tab');
  await expect(second.getByRole('button', { name: a.order.save }).first()).toBeDisabled();

  // The toast of a conflict says what to do next: no timer hides it, the cross does.
  await page.clock.install();
  await page.getByRole('button', { name: a.order.save }).first().click();
  await expect(page.getByText(a.order.stale)).toBeVisible();
  const toast = page.locator('.toast');
  await expect(toast).toHaveText(ru.error.stale);
  await page.clock.fastForward(15_000);
  await expect(toast).toBeVisible();
  await toast.getByRole('button', { name: ru.common.close }).click();
  await expect(toast).toHaveCount(0);
  await expect(page.getByLabel(a.order.diagnosis)).toHaveValue('battery is swollen');
  await page.getByRole('button', { name: a.order.refresh }).click();
  await expect(page.getByLabel(a.order.diagnosis)).toHaveValue('battery is swollen');
  await page.getByRole('button', { name: a.order.save }).first().click();
  await expect(page.getByText(a.order.stale)).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel(a.order.diagnosis)).toHaveValue('battery is swollen');
});
