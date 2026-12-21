// AVITTA · recebe os avisos enviados pelo servidor, mesmo com o app fechado.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(data.title || 'AVITTA', {
      body: data.body || '',
      tag: data.tag,
      icon: self.registration.scope + 'pwa-192x192.png',
      badge: self.registration.scope + 'pwa-192x192.png',
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) if ('focus' in client) return client.focus();
      return self.clients.openWindow(self.registration.scope);
    }),
  );
});
