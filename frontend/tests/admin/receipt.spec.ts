import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import ru from '../../src/i18n/ru.json' with { type: 'json' };
import { call, employee, openAs } from './helpers';

const a = ru.admin;
const jsQrPath = createRequire(import.meta.url).resolve('jsqr');

/** Reads the QR code drawn as SVG on the page: paint it on a canvas and decode it with jsQR in the browser. */
async function readQr(page: Page, label: string): Promise<string | null> {
  await page.addScriptTag({ path: jsQrPath });
  return page.getByRole('img', { name: label }).evaluate(async (svg) => {
    const size = 400;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size);
    const decode = (
      window as unknown as { jsQR: (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null }
    ).jsQR;
    return decode(pixels.data, size, size)?.data ?? null;
  });
}

for (const size of ['a4', '80']) {
  test(`receipt ${size}: QR leads to the tracking page, no admin menu in print`, async ({
    page,
    baseURL,
  }, info) => {
    test.skip(info.project.name !== 'desktop', 'print does not depend on the screen');
    const seller = await employee(baseURL!, ['SELLER']);
    await openAs(page, seller);
    const points = await call<{ id: string }[]>(page.request, 'GET', 'api/v1/admin/points');
    const order = await call<{ id: string; trackingCode: string; number: string }>(
      page.request,
      'POST',
      'api/v1/admin/orders',
      {
        phone: '+7 916 000-22-33',
        pointId: points[0].id,
        deviceName: 'Nokia 3310',
        serviceIds: [],
        problem: 'no sound',
      },
    );
    // A work typed by hand with a "from" price: the receipt reads "from" at the work and the total.
    const added = await call<{ version: number; items: { id: string }[] }>(
      page.request,
      'POST',
      `api/v1/admin/orders/${order.id}/items`,
      { name: 'Battery', priceRub: 2500 },
    );
    await call(page.request, 'PUT', `api/v1/admin/orders/${order.id}/items/${added.items[0].id}`, {
      priceRub: 2500,
      fromPrice: true,
      version: added.version,
    });
    await page.addInitScript(() => {
      window.print = () => undefined;
    });
    await page.goto(`admin/orders/${order.id}/receipt?size=${size}`);
    await expect(page.getByRole('heading', { name: new RegExp(order.number) })).toBeVisible();

    const link = await readQr(page, a.receipt.trackQr);
    expect(link).toMatch(new RegExp(`/lcd/o/${order.trackingCode}$`));
    await expect(page.getByText(a.receipt.termsStub)).toBeVisible();
    const from = ru.common.price.from.replace('{price}', ru.track.rub.replace('{sum}', '2\u00a0500'));
    await expect(page.getByText(from).first()).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('button', { name: a.receipt.print })).toBeHidden();
    await expect(page.getByRole('navigation', { name: a.title })).toHaveCount(0);
    const pdf = await page.pdf({ preferCSSPageSize: true });
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  });
}
