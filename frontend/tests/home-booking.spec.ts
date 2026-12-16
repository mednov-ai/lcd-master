import { expect, test, type Page } from '@playwright/test';
import ru from '../src/i18n/ru.json' with { type: 'json' };
import { site, stubSite } from './home-stubs';

/** A paste the way a browser sends it: the field reads the clipboard text from the event. */
async function paste(page: Page, text: string) {
  await page
    .locator('#book')
    .getByLabel(site.form.phone)
    .evaluate((input, value) => {
      const data = new DataTransfer();
      data.setData('text/plain', value);
      input.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }),
      );
    }, text);
}

const form = (page: Page) => page.locator('#book');

async function fill(page: Page, phone: string, consent = true) {
  await form(page).getByLabel(site.form.name).fill('Ivan');
  await form(page).getByLabel(site.form.phone).fill(phone);
  if (consent)
    await form(page)
      .getByRole('checkbox', { name: new RegExp(site.form.consent) })
      .check();
}

const send = (page: Page) => form(page).getByRole('button', { name: site.form.send }).click();

test.describe('phone mask', () => {
  const field = (page: Page) => form(page).getByLabel(site.form.phone);

  test('typed digits become +7 (XXX) XXX-XX-XX, letters and an 11th digit do not get in', async ({
    page,
  }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    await field(page).click();
    await page.keyboard.type('96a3656431299');
    await expect(field(page)).toHaveValue('(963) 656-43-12');
    await expect(form(page).locator('.phone__prefix')).toHaveText('+7');
    await form(page)
      .getByRole('checkbox', { name: new RegExp(site.form.consent) })
      .check();
    await send(page);
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toBeVisible();
    expect(stubs.requests[0]).toMatchObject({ phone: '+79636564312' });
  });

  test('a country code typed out of habit is dropped, Backspace skips the dashes', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await field(page).click();
    await page.keyboard.type('89636564312');
    await expect(field(page)).toHaveValue('(963) 656-43-12');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect(field(page)).toHaveValue('(963) 656-4');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(field(page)).toHaveValue('(963) 656-43');
  });

  for (const [pasted, shown] of [
    ['8 (963) 656-43-12', '(963) 656-43-12'],
    ['+7 963 656 43 12', '(963) 656-43-12'],
  ]) {
    test(`a pasted "${pasted}" becomes the number`, async ({ page }) => {
      await stubSite(page);
      await page.goto('./');
      await field(page).click();
      await paste(page, pasted);
      await expect(field(page)).toHaveValue(shown);
    });
  }

  test('a pasted text that is not a number keeps the input and explains', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    await field(page).click();
    await page.keyboard.type('963');
    await paste(page, 'call me later');
    await expect(field(page)).toHaveValue('(963');
    await expect(form(page).getByText(ru.ui.phone.paste)).toBeVisible();
  });
});

test.describe('booking', () => {
  test('the request carries the model and the ticked services', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await page.getByRole('checkbox', { name: /^Screen,/ }).click();
    await expect(form(page).getByText('iPhone 13')).toBeVisible();
    await fill(page, '+7 916 123-45-67');
    await send(page);
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toBeVisible();
    expect(stubs.requests).toEqual([
      {
        name: 'Ivan',
        phone: '+79161234567',
        modelSlug: 'apple-iphone-13',
        serviceIds: ['screen'],
        comment: null,
        consent: true,
        contactChannel: null,
        website: null,
      },
    ]);
  });

  test('a short phone and a missing consent stop the form before the server', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    await fill(page, '12345', false);
    await send(page);
    await expect(form(page).getByText(site.form.phoneBad)).toBeVisible();
    await expect(form(page).getByText(site.form.consentRequired)).toBeVisible();
    expect(stubs.requests).toEqual([]);
  });

  test('a field error from the server is shown at the field and in the toast', async ({ page }) => {
    await stubSite(page, {
      requestAnswer: {
        status: 400,
        json: {
          code: 'error.validation',
          message: 'Check the form',
          fields: { phone: 'Phone is not valid' },
        },
      },
    });
    await page.goto('./');
    await fill(page, '+7 999 000-00-00');
    await send(page);
    await expect(form(page).getByText('Phone is not valid')).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'Check the form' })).toBeVisible();
  });

  test('too many requests: the server text with the phone number appears in the toast', async ({ page }) => {
    await stubSite(page, {
      requestAnswer: {
        status: 429,
        json: {
          code: 'request.rate-limited',
          message: 'Too many requests, call +7 (963) 656-43-12',
          fields: {},
        },
      },
    });
    await page.goto('./');
    await fill(page, '+7 916 123-45-67');
    await send(page);
    await expect(page.getByRole('alert').filter({ hasText: '+7 (963) 656-43-12' })).toBeVisible();
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toHaveCount(0);
  });

  test('after a service is ticked the book button glints once', async ({ page }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    await expect(page.locator('.btn--glint')).toHaveCount(0);
    await page.getByRole('checkbox', { name: /^Screen,/ }).click();
    expect(await page.locator('.btn--glint').count()).toBeGreaterThan(0);
  });
});

test.describe('points and reviews', () => {
  test('both points with route links and the reviews with ratings', async ({ page }) => {
    await stubSite(page);
    await page.goto('./');
    const points = page.locator('.map__pt');
    await expect(points).toHaveCount(2);
    await expect(points.nth(1)).toContainText(site.points['160362000865'].note);
    await expect(points.nth(0)).toContainText(site.points['7858604854'].address);
    await expect(points.nth(1)).toContainText(site.points['160362000865'].address);
    await expect(points.nth(1).getByRole('link', { name: site.map.route })).toHaveAttribute(
      'href',
      /yandex\.ru\/maps/,
    );
    await points.nth(1).getByRole('button').click();
    await expect(points.nth(1)).toHaveClass(/is-on/);

    await expect(page.locator('.rv:not(.rv--copy)')).toHaveCount(2);
    await expect(page.locator('.rv-src a').first()).toContainText(
      site.reviews.count.many.replace('{n}', '349'),
    );
  });

  test('if the maps script fails, the addresses stay and no error shows', async ({ page }) => {
    await stubSite(page, { mapsKey: 'test-key' });
    await page.route('https://api-maps.yandex.ru/**', (route) => route.abort());
    await page.goto('./');
    await expect(page.locator('.map__pt')).toHaveCount(2);
    await expect(page.locator('.map__frame')).toBeAttached();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('each point says what it does, and "repairs at" next to booking marks the repair point', async ({
    page,
  }) => {
    await stubSite(page);
    await page.goto('./?model=apple-iphone-13');
    const points = page.locator('.map__pt');
    await expect(points.nth(0)).toContainText(site.points['7858604854'].offer);
    await expect(points.nth(1)).toContainText(site.points['160362000865'].offer);
    await expect(page.locator('.site-ft__points li')).toHaveCount(2);
    await expect(page.locator('.site-ft__points li').first()).toContainText(
      site.points['7858604854'].address,
    );
    await expect(page.locator('#contacts')).toContainText(site.points['7858604854'].address);
    await page.locator('#visit').scrollIntoViewIfNeeded();
    await expect(page.locator('#visit')).toContainText(site.points['7858604854'].address);
    await expect(page.locator('.site-ft').getByRole('link', { name: site.footer.staff })).toHaveAttribute(
      'href',
      /\/admin$/,
    );

    const repair = site.points['7858604854'].title;
    await form(page).getByRole('link', { name: repair }).click();
    await expect(points.nth(0)).toHaveClass(/is-on/);
    await expect(page).toHaveURL(/#where$/);
  });
});

test.describe('contact channel', () => {
  const channel = (page: Page, name: string) =>
    form(page).getByRole('group', { name: site.form.channel }).getByRole('button', { name });

  test('the chosen channel goes with the request, a second press takes it back', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    await fill(page, '9636564312');
    await channel(page, site.form.channelTelegram).click();
    await channel(page, site.form.channelTelegram).click();
    await expect(channel(page, site.form.channelTelegram)).toHaveAttribute('aria-pressed', 'false');
    await channel(page, site.form.channelWhatsapp).click();
    await expect(channel(page, site.form.channelWhatsapp)).toHaveAttribute('aria-pressed', 'true');
    await expect(channel(page, site.form.channelWhatsapp)).toHaveCSS('background-color', 'rgb(46, 63, 85)');
    await form(page).screenshot({ path: `test-results/book-channel-${page.viewportSize()?.width}.png` });
    await send(page);
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toBeVisible();
    expect(stubs.requests[0]).toMatchObject({ contactChannel: 'WHATSAPP' });
  });

  test('nothing is chosen at first and the request goes without a channel', async ({ page }) => {
    const stubs = await stubSite(page);
    await page.goto('./');
    for (const name of [site.form.channelPhone, site.form.channelWhatsapp, site.form.channelTelegram])
      await expect(channel(page, name)).toHaveAttribute('aria-pressed', 'false');
    await fill(page, '9636564312');
    await send(page);
    await expect(form(page).getByRole('heading', { name: site.form.doneTitle })).toBeVisible();
    expect(stubs.requests[0]).toMatchObject({ contactChannel: null });
  });
});
