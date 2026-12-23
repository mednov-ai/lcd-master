import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import names from '../../src/admin/names/names.fixture.json' with { type: 'json' };
import { admin, call, employee, openAs } from './helpers';

/** Contact with the customer, manual requests, reminders, response speed, templates (request-contact-sla). */
const a = ru.admin;

function phoneDigits(): string {
  return String(Date.now()).slice(-7);
}

async function siteRequest(page: Page, name: string, digits: string) {
  const sent = await page.request.post('api/v1/requests', {
    data: { name, phone: `+7 916 ${digits}`, comment: 'cracked screen', consent: true },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();
}

test('WhatsApp at a new request takes it, opens wa.me with the text and keeps the phone out of our API', async ({
  page,
  baseURL,
  context,
}) => {
  const digits = phoneDigits();
  await siteRequest(page, 'Alexey', digits);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/requests?status=NEW');
  const row = page
    .getByRole('listitem')
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();

  const contact = page.waitForResponse(
    (r) => r.url().includes('/contact') && r.request().method() === 'POST',
  );
  await row.getByRole('button', { name: a.contact.channels.WHATSAPP }).click();
  const answered = await contact;
  expect(answered.ok()).toBeTruthy();
  expect(answered.url()).not.toContain(digits);
  expect(answered.request().postData()).not.toContain(digits);
  // The request is taken, but the window with the text stays until the employee taps "Open".
  await expect(row.getByText(a.requests.status.IN_PROGRESS, { exact: true })).toBeVisible();

  const open = row.getByRole('link', {
    name: a.contact.open.replace('{channel}', a.contact.channels.WHATSAPP),
  });
  await expect(open).toHaveAttribute('href', new RegExp(`^https://wa\\.me/7916${digits}\\?text=`));
  const text = row.getByLabel(a.contact.text);
  await expect(text).toHaveValue(/Alexey/);
  await expect(text).not.toHaveValue(/\{/);

  await page.goto('admin/requests?status=IN_PROGRESS');
  const taken = page
    .getByRole('listitem')
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();
  const line = a.requests.takenByVia
    .replace('{name}', seller.name)
    .replace('{channel}', a.contact.channels.WHATSAPP);
  await expect(taken.getByText(line)).toBeVisible();
});

test('a request for a caller is in work at once, with the model typed as it is', async ({
  page,
  baseURL,
}) => {
  const digits = phoneDigits();
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/requests');
  await page.getByRole('link', { name: a.requests.add }).click();
  await expect(page.getByRole('heading', { name: a.requests.newTitle })).toBeVisible();
  await page.getByLabel(a.requests.from).selectOption('CALL');
  await page.getByLabel(a.order.phone).fill(`916${digits}`);
  await page.getByRole('combobox', { name: a.order.name }).pressSequentially(names.requestPrefix);
  await page.getByRole('option', { name: names.requestName, exact: true }).click();
  await page.getByRole('combobox', { name: a.order.device }).fill('poco x6 neo');
  await page.getByLabel(a.contact.preferred).selectOption('TELEGRAM');
  await page.getByLabel(a.requests.problem).fill('does not charge');
  await page.getByRole('button', { name: a.requests.create }).click();

  await expect(page).toHaveURL(/status=IN_PROGRESS/);
  const row = page
    .getByRole('listitem')
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();
  await expect(row.locator('.adm-chip').getByText(a.requests.source.CALL, { exact: true })).toBeVisible();
  await expect(row.getByText('poco x6 neo')).toBeVisible();
  await expect(row.getByText(names.requestName)).toBeVisible();
  await expect(row.getByRole('button', { name: a.contact.channels.TELEGRAM })).not.toHaveClass(/btn--ghost/);
});

test('a master sees neither requests nor the new request page', async ({ page, baseURL }) => {
  const master = await employee(baseURL!, ['MASTER']);
  await openAs(page, master, 'admin/requests/new');
  await expect(page.getByRole('heading', { name: a.requests.newTitle })).toHaveCount(0);
  await expect(page.getByRole('link', { name: a.menu.reminders })).toHaveCount(0);
});

test('an order offers the template by its status, a contact goes into its history', async ({
  page,
  baseURL,
}) => {
  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin');
  const points = await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/points');
  const order = await call<{ id: string; version: number }>(page.request, 'POST', 'api/v1/admin/orders', {
    phone: `+7916${phoneDigits()}`,
    name: 'Petr',
    pointId: points[0].id,
    deviceName: 'Honor X9b',
    problem: 'Glass',
  });
  await call(page.request, 'POST', `api/v1/admin/orders/${order.id}/status`, {
    status: 'READY',
    version: order.version,
  });
  await page.goto(`admin/orders/${order.id}`);
  await page.getByRole('button', { name: a.contact.channels.TELEGRAM }).click();
  await expect(page.getByLabel(a.contact.template)).toHaveValue('ORDER_READY');
  await expect(page.getByLabel(a.contact.text)).toHaveValue(/Petr/);
  // On a phone the history is folded (specs/admin-mobile).
  const history = page.locator('details:not([open]) > summary', { hasText: a.order.historyTitle });
  if (await history.count()) await history.click();
  await expect(page.getByText(`${a.event.CONTACT} · ${a.contact.channels.TELEGRAM}`)).toBeVisible();
});

test('the administrator edits a template with Russian placeholders and sees the speed report', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one path is enough');
  await openAs(page, admin(), 'admin/templates');
  const form = page.locator('form').filter({ hasText: a.templates.kinds.ORDER_PART });
  const body = form.getByRole('textbox');
  const before = await body.inputValue();
  expect(before).toContain(`{${a.templates.tokens.number}}`);

  await body.fill('{nmae}');
  await form.getByRole('button', { name: a.templates.save }).click();
  await expect(form.locator('.field__error')).toBeVisible();
  await body.fill(before);
  await form.getByRole('button', { name: a.templates.save }).click();
  await expect(page.getByText(a.templates.saved)).toBeVisible();

  await page.getByRole('link', { name: a.menu.speed }).first().click();
  await expect(page.getByRole('heading', { name: a.speed.title })).toBeVisible();
  await page.getByRole('tab', { name: a.speed.periods.MONTH }).click();
  await expect(page.getByText(a.speed.median).first()).toBeVisible();
});
