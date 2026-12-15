import { expect, test } from '@playwright/test';
import { stubSite } from './home-stubs';

// Safari shows neither an SVG tab icon nor one outside the links, so the site lists PNG icons under its base path.
test('the site lists its icons under its own path and each of them is an image', async ({
  page,
  baseURL,
}) => {
  await stubSite(page);
  const base = new URL(baseURL!).pathname;
  const fromRoot: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/favicon.ico') fromRoot.push(request.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const links = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href') ?? ''));
  expect(hrefs).toEqual([
    `${base}favicon.svg`,
    `${base}site-icon-32.png`,
    `${base}site-icon-16.png`,
    `${base}site-icon-180.png`,
  ]);
  for (const href of hrefs) {
    const response = await page.request.get(new URL(href, baseURL).toString());
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toMatch(/^image\//);
  }
  expect(fromRoot).toEqual([]);
});
