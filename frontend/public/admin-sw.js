/*
 * Service worker of the admin: shows staff notifications about new requests (specs/staff-web-push).
 * It caches nothing. Texts come from the server inside the encrypted message.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const message = event.data ? event.data.json() : null;
  if (!message) return;
  const icon = new URL('admin-icon-192.png', self.location.href).href;
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: message.body,
      tag: message.tag,
      icon,
      badge: icon,
      data: { path: message.path },
    }),
  );
});

/** Opens the place of the notification in a tab of the admin that is already open, or in a new one. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || '';
  const url = new URL(path, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
      const tab = tabs.find((client) => client.url.startsWith(self.registration.scope));
      if (tab && 'navigate' in tab) return tab.navigate(url).then((opened) => (opened || tab).focus());
      return self.clients.openWindow(url);
    }),
  );
});
