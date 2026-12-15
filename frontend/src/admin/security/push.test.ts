import { afterEach, describe, expect, it } from 'vitest';
import { base64UrlToBytes, installAdminManifest, isIos, workerScope, workerUrl } from './push';

describe('push helpers', () => {
  afterEach(() => {
    document.head.innerHTML = '';
  });

  it('registers the worker and its scope from the build base', () => {
    expect(workerUrl('/lcd/', 'https://example.test')).toBe('https://example.test/lcd/admin-sw.js');
    expect(workerScope('/lcd/')).toBe('/lcd/admin/');
  });

  it('has no "/lcd" when the site is at the domain root', () => {
    expect(workerUrl('/', 'https://lcd-master.ru')).toBe('https://lcd-master.ru/admin-sw.js');
    expect(workerScope('/')).toBe('/admin/');
    installAdminManifest('Admin', '/');
    expect(document.head.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      '/admin.webmanifest',
    );
    expect(document.head.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe(
      '/admin-icon-180.png',
    );
  });

  it('adds the manifest and the iOS tags once', () => {
    installAdminManifest('Admin', '/lcd/');
    installAdminManifest('Admin', '/lcd/');
    expect(document.head.querySelectorAll('link[rel="manifest"]')).toHaveLength(1);
    expect(document.head.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      '/lcd/admin.webmanifest',
    );
    expect(
      document.head.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content'),
    ).toBe('Admin');
  });

  it('replaces the site home screen icon with the admin one', () => {
    document.head.innerHTML = '<link rel="apple-touch-icon" sizes="180x180" href="/lcd/site-icon-180.png">';
    installAdminManifest('Admin', '/lcd/');
    const icons = document.head.querySelectorAll('link[rel="apple-touch-icon"]');
    expect(icons).toHaveLength(1);
    expect(icons[0].getAttribute('href')).toBe('/lcd/admin-icon-180.png');
  });

  it('decodes the server key from base64url', () => {
    expect(Array.from(base64UrlToBytes('AP8-_w'))).toEqual([0, 255, 62, 255]);
  });

  it('knows an iPhone and an iPad that says Macintosh', () => {
    const nav = (userAgent: string, maxTouchPoints = 0) => ({ userAgent, maxTouchPoints }) as Navigator;
    expect(isIos(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'))).toBe(true);
    expect(isIos(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5))).toBe(true);
    expect(isIos(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'))).toBe(false);
  });
});
