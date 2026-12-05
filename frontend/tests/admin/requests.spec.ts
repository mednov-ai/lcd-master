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
