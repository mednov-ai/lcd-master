import type { Locator, Page } from '@playwright/test';

/**
 * The key that walks every control. Safari by default stops Tab only at fields and walks links and buttons
 * with Option+Tab; WebKit of Playwright does the same.
 */
export function tabKey(browserName: string): string {
  return browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
}

/**
 * Puts the page into keyboard mode by a real step of the keyboard: after it focus() draws what Tab would
 * draw. A modifier key alone is not enough in WebKit once the mouse has been used.
 */
export async function keyboardMode(page: Page): Promise<void> {
  await page.keyboard.press('Alt+Tab');
}

/** Room around an element where its focus frame may be drawn. */
const MARGIN = 12;

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Number of pixels that focus changes enough to be seen: before and after differ by 3:1 or more
 * (WCAG 1.4.11 for a focus frame). Both pictures are compared in the page itself, on a canvas.
 */
function changedPixels(page: Page, before: Buffer, after: Buffer): Promise<number> {
  const pictures = [before.toString('base64'), after.toString('base64')];
  return page.evaluate(async ([a, b]) => {
    const read = async (base64: string) => {
      const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    };
    const luminance = (data: Uint8ClampedArray, i: number) => {
      const linear = [0, 1, 2].map((k) => {
        const c = data[i + k] / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const [one, two] = [await read(a), await read(b)];
    let changed = 0;
    for (let i = 0; i < one.length; i += 4) {
      const [x, y] = [luminance(one, i), luminance(two, i)];
      const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      if (ratio >= 3) changed++;
    }
    return changed;
  }, pictures);
}

/**
 * How many pixels show that [target] has the keyboard focus. The page must already be in keyboard mode
 * (a key was pressed), so that focus() draws what Tab would draw.
 */
export async function focusPixels(page: Page, target: Locator): Promise<number> {
  await target.evaluate((el) => {
    (document.activeElement as HTMLElement | null)?.blur();
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  });
  let box = await target.boundingBox();
  if (!box) return 0;
  if (box.y + box.height <= 0) {
    // Out of the screen until it has the focus (the skip link): its place in focus is what to compare.
    await target.focus();
    box = (await target.boundingBox()) ?? box;
    await target.evaluate((el) => (el as HTMLElement).blur());
  }
  const view = page.viewportSize()!;
  const x = Math.max(0, Math.floor(box.x - MARGIN));
  const y = Math.max(0, Math.floor(box.y - MARGIN));
  const clip: Clip = {
    x,
    y,
    width: Math.min(view.width, Math.ceil(box.x + box.width + MARGIN)) - x,
    height: Math.min(view.height, Math.ceil(box.y + box.height + MARGIN)) - y,
  };
  if (clip.width <= 0 || clip.height <= 0) return 0;
  const before = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
  await target.focus();
  const after = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
  await target.evaluate((el) => (el as HTMLElement).blur());
  return changedPixels(page, before, after);
}

/** Every element of [scope] that Tab stops at and that is on the screen now. */
export async function tabStops(scope: Locator): Promise<Locator[]> {
  const all = scope.locator(
    'a[href], button:not([disabled]), input:not([type="hidden"]), select, textarea, summary',
  );
  const out: Locator[] = [];
  for (const stop of await all.all()) {
    const shown = await stop.evaluate(
      (el) =>
        el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) &&
        (el as HTMLElement).tabIndex >= 0 &&
        !el.closest('[inert]') &&
        el.getBoundingClientRect().width > 0,
    );
    if (shown) out.push(stop);
  }
  return out;
}

/** A short name of an element for a failure message. */
export function describeStop(stop: Locator): Promise<string> {
  return stop.evaluate((el) => {
    const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30);
    return `${el.tagName.toLowerCase()}.${el.className.toString().split(' ').join('.')} "${text}"`;
  });
}
