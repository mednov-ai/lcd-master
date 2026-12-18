import { readFileSync } from 'node:fs';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { expect, request as playwrightRequest, type APIRequestContext, type Page } from '@playwright/test';

export type Role = 'ADMIN' | 'MASTER' | 'SELLER';

export interface Account {
  username: string;
  password: string;
  name: string;
}

/** Bootstrap administrator of the test database; the password is read from a private file, never from Git. */
export function admin(): Account {
  const username = process.env.LCD_E2E_ADMIN;
  const file = process.env.LCD_E2E_PASSWORD_FILE;
  if (!username || !file)
    throw new Error('Set LCD_E2E_ADMIN and LCD_E2E_PASSWORD_FILE (see playwright.admin.config.ts)');
  return { username, password: readFileSync(file, 'utf8').trim(), name: username };
}

export function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

async function csrf(api: APIRequestContext): Promise<Record<string, string>> {
  const answer = await api.get('api/v1/auth/csrf');
  expect(answer.ok()).toBeTruthy();
  const body = (await answer.json()) as { headerName: string; token: string };
  return { [body.headerName]: body.token };
}

/** Signs [api] in with a password; the browser of a page shares cookies with page.request. */
export async function signIn(api: APIRequestContext, account: Account): Promise<void> {
  const headers = await csrf(api);
  const answer = await api.post('api/v1/auth/password', {
    headers,
    data: { username: account.username, password: account.password },
  });
  expect(answer.ok(), await answer.text()).toBeTruthy();
}

/** Calls the API as whoever [api] is signed in as; fails the test on an error answer. An empty answer is undefined. */
export async function call<T>(
  api: APIRequestContext,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  data?: unknown,
): Promise<T> {
  const headers = await csrf(api);
  const answer = await api.fetch(path, { method, headers, data });
  const text = await answer.text();
  expect(answer.ok(), `${method} ${path}: ${text}`).toBeTruthy();
  return (text === '' ? undefined : JSON.parse(text)) as T;
}

async function adminApi(baseURL: string): Promise<APIRequestContext> {
  const api = await playwrightRequest.newContext({ baseURL });
  await signIn(api, admin());
  return api;
}

/**
 * New employee with [roles]. With [ready] the temporary password is already changed,
 * so the employee lands in the admin at once.
 */
export async function employee(baseURL: string, roles: Role[], ready = true): Promise<Account> {
  const api = await adminApi(baseURL);
  const username = unique(roles.join('-').toLowerCase());
  const temporary = unique('temp-pass');
  const name = unique('Staff');
  await call(api, 'POST', 'api/v1/admin/staff', { username, name, roles, temporaryPassword: temporary });
  await api.dispose();
  if (!ready) return { username, password: temporary, name };
  const own = await playwrightRequest.newContext({ baseURL });
  const password = unique('own-pass');
  await signIn(own, { username, password: temporary, name });
  await call(own, 'POST', 'api/v1/admin/security/password', { current: temporary, next: password });
  await own.dispose();
  return { username, password, name };
}

/** Turns off the account of [username], as an administrator does in "Staff". */
export async function disable(baseURL: string, username: string): Promise<void> {
  const api = await adminApi(baseURL);
  type Row = { id: string; username: string; name: string; roles: Role[]; version: number };
  const rows = await call<Row[]>(api, 'GET', 'api/v1/admin/staff');
  const row = rows.find((r) => r.username === username)!;
  await call(api, 'PUT', `api/v1/admin/staff/${row.id}`, {
    name: row.name,
    roles: row.roles,
    enabled: false,
    version: row.version,
  });
  await api.dispose();
}

/** Opens [path] of the admin already signed in as [account]. */
export async function openAs(page: Page, account: Account, path = 'admin'): Promise<void> {
  await signIn(page.request, account);
  await page.goto(path);
}

/** Signs out from the admin: from the header on a computer, from "More" on a phone (specs/admin-mobile). */
export async function logout(page: Page): Promise<void> {
  const narrow = (page.viewportSize()?.width ?? 0) <= 640;
  if (narrow) {
    await page
      .getByRole('navigation', { name: ru.admin.menu.bar })
      .getByRole('link', { name: ru.admin.menu.more })
      .click();
    await page.getByRole('button', { name: ru.admin.more.logout }).click();
    return;
  }
  await page.getByRole('button', { name: ru.admin.menu.logout }).click();
}
