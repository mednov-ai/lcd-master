import { expect, test, type Page } from '@playwright/test';
import { admin, call, openAs } from './helpers';
import ru from '../../src/i18n/ru.json' with { type: 'json' };

/**
 * One form layout in every admin section (specs/admin-workspace, "Uniform form layout"):
 * the controls of a row share top and bottom, hints and errors do not move them, no sideways scroll on a phone.
 */

interface Box {
  what: string;
  top: number;
  bottom: number;
}

/** Controls of every labelled form row and every two-column block on the page, grouped by row. */
async function rows(page: Page): Promise<Box[][]> {
  return page.evaluate(() => {
    // The phone field's frame is the control: its input sits inside the frame, after "+7".
    const control = '.phone, input:not([type=checkbox]):not([type=hidden]), select, .btn, .adm-check';
    const box = (el: Element, what: string) => {
      const r = el.getBoundingClientRect();
      return { what, top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 60);
    const result: { what: string; top: number; bottom: number }[][] = [];
    const visible = (el: Element) => el.getBoundingClientRect().height > 0;
    for (const row of document.querySelectorAll('.adm-row, .adm-grid2')) {
      if (!visible(row)) continue;
      const boxes = [];
      for (const child of row.children) {
        if (!visible(child)) continue;
        if (child.classList.contains('field')) {
          const own = child.querySelector(control);
          // Text areas are taller on purpose; they only have to start at the same line.
          if (own && own.tagName !== 'TEXTAREA') boxes.push(box(own, name(own)));
          continue;
        }
        if (child.matches(control)) boxes.push(box(child, name(child)));
      }
      // A row that wrapped onto a second line is compared line by line.
      const lines = new Map<number, typeof boxes>();
      for (const b of boxes) {
        const key = [...lines.keys()].find((top) => Math.abs(top - b.top) < 24) ?? b.top;
        lines.set(key, [...(lines.get(key) ?? []), b]);
      }
      for (const line of lines.values()) if (line.length > 1) result.push(line);
    }
    return result;
  });
}

async function expectAligned(page: Page, where: string) {
  for (const line of await rows(page)) {
    const [first, ...rest] = line;
    for (const other of rest) {
      const label = `${where}: ${other.what} beside ${first.what}`;
      expect(Math.abs(other.top - first.top), label).toBeLessThanOrEqual(1);
      expect(Math.abs(other.bottom - first.bottom), label).toBeLessThanOrEqual(1);
    }
  }
}

async function expectNoSideScroll(page: Page, where: string) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide, `${where}: page wider than the screen`).toBeLessThanOrEqual(0);
}

test('fields and buttons of a row stand on one line in every admin section', async ({ page }) => {
  await openAs(page, admin());
  const orders = await call<{ items: { id: string }[] }>(page.request, 'GET', 'api/v1/admin/orders');
  const brands = await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/brands');
  const models = await call<{ id: string }[]>(
    page.request,
    'GET',
    `api/v1/admin/models?brandId=${brands[0].id}`,
  );
  const paths = [
    'admin',
    'admin/orders/new',
    'admin/requests',
    'admin/requests/new',
    'admin/requests/reminders',
    'admin/speed',
    'admin/templates',
    'admin/prices',
    `admin/prices/models/${models[0].id}`,
    'admin/prices/favorites',
    'admin/prices/services',
    'admin/prices/search',
    'admin/staff',
    'admin/security',
    'admin/more',
  ];
  if (orders.items[0]) paths.push(`admin/orders/${orders.items[0].id}`);
  for (const path of paths) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.adm-title, h1').first()).toBeVisible();
    await expectAligned(page, path);
    await expectNoSideScroll(page, path);
  }
});

test('an error under a field does not move the button beside it', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'on a phone the button stands under the field, in a column');
  await openAs(page, admin());
  const row = page.locator('form.adm-row').first();
  const button = row.locator('.btn');
  const before = await button.boundingBox();
  // A two-line error, as the server would put it under the field.
  await row
    .locator('.field')
    .first()
    .evaluate((field) => {
      field.classList.add('field--error');
      const error = document.createElement('span');
      error.className = 'field__error';
      error.textContent =
        'Error text long enough to take two lines on a phone screen, and then some more words';
      field.append(error);
    });
  const after = await button.boundingBox();
  expect(after?.y).toBe(before?.y);
  await expectAligned(page, 'orders search with an error');
});

test('the visit and refusal forms of a request stand on one line', async ({ page }) => {
  const digits = String(Date.now()).slice(-7);
  const sent = await page.request.post('api/v1/requests', {
    data: { name: 'Layout', phone: `+7 916 ${digits}`, consent: true },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();
  await openAs(page, admin(), 'admin/requests?status=NEW');
  const row = page
    .getByRole('listitem')
    .filter({ has: page.locator(`a[href="tel:+7916${digits}"]`) })
    .first();
  // On a phone the steps other than the main one wait under "More" (specs/admin-mobile).
  await expect(row.getByRole('button', { name: ru.admin.requests.makeOrder })).toBeVisible();
  const more = row.getByRole('button', { name: ru.admin.requests.more });
  if (await more.count()) await more.click();
  await row.getByRole('button', { name: ru.admin.requests.visit }).click();
  await expect(row.getByRole('form', { name: ru.admin.requests.visitTitle })).toBeVisible();
  await expectAligned(page, 'visit form');
  await expectNoSideScroll(page, 'visit form');
  await row.getByRole('button', { name: ru.admin.requests.cancel }).first().click();
  await expect(row.getByRole('form', { name: ru.admin.requests.refuseTitle })).toBeVisible();
  await expectAligned(page, 'refusal form');
  await expectNoSideScroll(page, 'refusal form');
});
