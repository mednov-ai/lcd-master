import { expect, test } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { employee, openAs, unique } from './helpers';

const a = ru.admin;

test('an administrator adds an employee who then must change the password', async ({
  page,
  browser,
  baseURL,
}) => {
  const boss = await employee(baseURL!, ['ADMIN']);
  await openAs(page, boss, 'admin/staff');
  const username = unique('master');
  const temporary = unique('temp-pass');
  const form = page.locator('form', { has: page.getByRole('heading', { name: a.staff.create }) });
  await form.getByLabel(a.staff.username).fill(username);
  await form.getByLabel(a.staff.name).fill('Ivan');
  await form.getByLabel(a.roles.MASTER).check();
  await form.getByLabel(a.staff.tempPassword).fill(temporary);
  await form.getByRole('button', { name: a.staff.create }).click();
  const row = page.getByRole('listitem').filter({ hasText: username });
  await expect(row).toBeVisible();
  await expect(row.getByText(a.staff.mustChange)).toBeVisible();

  const other = await browser.newPage({ baseURL });
  await other.goto('admin');
  await other.getByLabel(a.login.username).fill(username);
  await other.getByLabel(a.login.password, { exact: true }).fill(temporary);
  await other.getByRole('button', { name: a.login.submit, exact: true }).click();
  await expect(other.getByRole('heading', { name: a.password.title })).toBeVisible();
  await other.close();
});
