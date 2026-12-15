/**
 * Browser side of staff notifications (specs/staff-web-push): the admin service worker, the push
 * subscription and the home screen manifest. Paths come from the build base, never from a fixed "/lcd".
 */

const DEVICE_KEY = 'lcd.push.device';

/** What the browser can do about notifications. */
export type PushSupport = 'ready' | 'ios-browser' | 'denied' | 'unsupported';

export function workerUrl(base = import.meta.env.BASE_URL, origin = window.location.origin): string {
  return new URL('admin-sw.js', new URL(base, origin)).href;
}

export function workerScope(base = import.meta.env.BASE_URL): string {
  return `${base}admin/`;
}

/** iPhone and iPad (also an iPad that says "Macintosh"); notifications work there only from the home screen. */
export function isIos(nav: Navigator = navigator): boolean {
  const ua = nav.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
}

function standalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function pushSupport(): PushSupport {
  if (isIos() && !standalone()) return 'ios-browser';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  return 'ready';
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function sameBytes(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.length) return false;
  const view = new Uint8Array(a);
  return view.every((byte, i) => byte === b[i]);
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register(workerUrl(), { scope: workerScope() });
  return navigator.serviceWorker.ready;
}

/** The subscription of this browser, or null; also null when the worker is not registered yet. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null;
  const found = await navigator.serviceWorker.getRegistration(workerScope());
  if (!found) return null;
  return found.pushManager.getSubscription();
}

/** Asks for the permission when needed and subscribes with the server key; a subscription for another key is replaced. */
export async function subscribe(publicKey: string): Promise<PushSubscriptionJSON> {
  const key = base64UrlToBytes(publicKey);
  const reg = await registration();
  const old = await reg.pushManager.getSubscription();
  if (old && !sameBytes(old.options.applicationServerKey, key)) await old.unsubscribe();
  const subscription = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return subscription.toJSON();
}

/** The browser has a subscription made for another server key (the keys were changed on the server). */
export function keyChanged(subscription: PushSubscription, publicKey: string): boolean {
  return !sameBytes(subscription.options.applicationServerKey, base64UrlToBytes(publicKey));
}

export async function unsubscribe(): Promise<void> {
  const subscription = await currentSubscription();
  if (subscription) await subscription.unsubscribe();
  forgetDevice();
}

export function ownDevice(): string | null {
  return window.localStorage.getItem(DEVICE_KEY);
}

export function rememberDevice(id: string): void {
  window.localStorage.setItem(DEVICE_KEY, id);
}

export function forgetDevice(): void {
  window.localStorage.removeItem(DEVICE_KEY);
}

/**
 * The manifest and the iOS tags of the admin: added only by the admin part, so the site added to a home
 * screen stays the site. Adding twice does nothing.
 */
export function installAdminManifest(title: string, base = import.meta.env.BASE_URL): void {
  const head = document.head;
  if (head.querySelector('link[rel="manifest"]')) return;
  const add = (tag: string, attributes: Record<string, string>) => {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    head.appendChild(element);
  };
  add('link', { rel: 'manifest', href: `${base}admin.webmanifest` });
  // The page already has the site icon: the admin replaces it, so iOS has only one to choose from.
  for (const siteIcon of head.querySelectorAll('link[rel="apple-touch-icon"]')) siteIcon.remove();
  add('link', { rel: 'apple-touch-icon', href: `${base}admin-icon-180.png` });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: title });
}
