import { expect, test, type Page } from '@playwright/test';

/** Script URLs the page requested while it loaded. */
async function scriptsLoaded(page: Page, path: string): Promise<string[]> {
  const urls: string[] = [];
  // The preview build has no backend of its own: API calls get a quick 404 instead of a local server.
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 404, json: { code: 'error.not-found', message: 'not found', fields: {} } }),
  );
  page.on('request', (request) => {
    if (request.resourceType() === 'script') urls.push(request.url());
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  return urls;
}

function chunk(urls: string[], name: string): string[] {
  return urls.filter((url) => url.includes(name));
}

test.describe('each part loads only its own code', () => {
  for (const path of ['./', 'o/some-code']) {
    test(`${path} does not load the admin`, async ({ page }) => {
      const urls = await scriptsLoaded(page, path);
      expect(chunk(urls, 'AdminApp')).toEqual([]);
    });
  }

  test('the home page does not load the privacy policy, its own page does', async ({ page }) => {
    expect(chunk(await scriptsLoaded(page, './'), 'PrivacyPage')).toEqual([]);
    expect(chunk(await scriptsLoaded(page, 'privacy'), 'PrivacyPage')).toHaveLength(1);
  });

  test('the admin loads its own chunk', async ({ page }) => {
    const urls = await scriptsLoaded(page, 'admin/');
    expect(chunk(urls, 'AdminApp')).toHaveLength(1);
  });

  test('the public page has no horizontal scroll', async ({ page }) => {
    await page.goto('./');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('logo animation', () => {
  test('runs normally and stops with prefers-reduced-motion', async ({ page }) => {
    await page.goto('admin/');
    await page.evaluate(() => {
      const holder = document.createElement('div');
      holder.innerHTML =
        '<svg class="lcd lcd--animate"><path class="lcd__ltr lcd__ltr--L" d="M0 0h1v1z"/></svg>';
      document.body.append(holder);
    });
    const letter = page.locator('.lcd--animate .lcd__ltr--L');
    await expect(letter).toHaveCSS('animation-name', 'lcd-fill-L');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(letter).toHaveCSS('animation-name', 'none');
    await expect(letter).toHaveCSS('opacity', '1');
  });
});
