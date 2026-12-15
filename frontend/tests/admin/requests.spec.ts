import { expect, test } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { employee, openAs } from './helpers';

const a = ru.admin;

test('a site request becomes an order with the request data, the request links to it', async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one path is enough');
  const prices = await page.request.get('api/v1/models/apple-iphone-13/prices');
  const model = (await prices.json()) as { services: { serviceId: string }[] };
  const digits = String(Date.now()).slice(-7);
  const phone = `+7 916 ${digits}`;
  const sent = await page.request.post('api/v1/requests', {
    data: {
      name: 'Anna',
      phone,
      modelSlug: 'apple-iphone-13',
      serviceIds: [model.services[1].serviceId],
      comment: 'cracked',
      consent: true,
    },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();

  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/requests?status=NEW');
  const row = page
    .getByRole('listitem')
    .filter({ hasText: 'Anna' })
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();
  await row.getByRole('button', { name: a.requests.makeOrder }).click();

  await expect(page.getByRole('heading', { name: a.order.fromRequest })).toBeVisible();
  await expect(page.getByLabel(a.order.name)).toHaveValue('Anna');
  // The phone from the request in the mask: +7 stands in front, the digits as (916) XXX-XX-XX.
  await expect(page.getByLabel(a.order.phone)).toHaveValue(
    `(916) ${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`,
  );
  await expect(page.getByRole('combobox', { name: a.order.device })).toHaveValue('iPhone 13');
  await expect(
    page.getByRole('group', { name: a.order.services }).getByRole('checkbox', { checked: true }),
  ).toHaveCount(1);
  await page.getByRole('button', { name: a.order.create }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/-\d{2}$/);

  await page.goto('admin/requests');
  const done = page
    .getByRole('listitem')
    .filter({ hasText: 'Anna' })
    .filter({ has: page.getByRole('link', { name: a.requests.openOrder }) });
  await expect(done.first()).toBeVisible();
});

test('after the call: take, wait at a point, refuse with a reason, reopen; every step in the history', async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one path is enough');
  const digits = String(Date.now()).slice(-7);
  const sent = await page.request.post('api/v1/requests', {
    data: { name: 'Boris', phone: `+7 916 ${digits}`, consent: true },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();

  const seller = await employee(baseURL!, ['SELLER']);
  await openAs(page, seller, 'admin/requests?status=NEW');
  const row = () =>
    page
      .getByRole('listitem')
      .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
      .first();

  await row().getByRole('button', { name: a.requests.take }).click();
  await expect(row()).toHaveCount(0);
  await page.goto('admin/requests?status=IN_PROGRESS');
  await expect(row().getByText(a.requests.status.IN_PROGRESS, { exact: true })).toBeVisible();

  await row().getByRole('button', { name: a.requests.visit }).click();
  const visit = row().getByRole('form', { name: a.requests.visitTitle });
  await expect(visit.getByLabel(a.requests.visitAt)).toHaveValue(/T12:00$/);
  await visit.getByRole('button', { name: a.requests.save }).click();
  await page.goto('admin/requests?status=WAITING');
  await expect(row().getByText(a.requests.status.WAITING, { exact: true })).toBeVisible();

  await row().getByRole('button', { name: a.requests.cancel }).click();
  const refuse = row().getByRole('form', { name: a.requests.refuseTitle });
  await refuse.getByRole('combobox', { name: a.requests.reason }).selectOption('OTHER');
  await refuse.getByRole('button', { name: a.requests.refuse }).click();
  await expect(refuse.getByLabel(a.requests.comment)).toHaveJSProperty('validity.valueMissing', true);
  await refuse.getByLabel(a.requests.comment).fill('moved to another city');
  await refuse.getByRole('button', { name: a.requests.refuse }).click();
  await page.goto('admin/requests?status=CANCELLED');
  await expect(row().getByText(`${a.requests.reasons.OTHER}: moved to another city`)).toBeVisible();

  await row().getByRole('button', { name: a.requests.reopen }).click();
  await page.goto('admin/requests?status=IN_PROGRESS');
  await row().getByRole('button', { name: a.requests.history }).click();
  const note = row().getByLabel(a.requests.note);
  await note.fill('call back after 18:00');
  await row().getByRole('button', { name: a.requests.addNote }).click();
  const history = row().locator('.adm-history__list > li');
  await expect(history.first()).toContainText('call back after 18:00');
  await expect(history).toHaveCount(5);
});
