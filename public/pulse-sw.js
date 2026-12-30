/* PRATIBHA PULSE — Minimal Web Push Service Worker */
/* Handles genuine Web Push payloads and safe relative-URL click navigation. */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'PRATIBHA',
    body: 'You have a new learning update.',
    targetUrl: '/dashboard',
    notificationId: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' ? parsed.body : payload.body,
          targetUrl:
            typeof parsed.targetUrl === 'string' &&
            parsed.targetUrl.startsWith('/') &&
            !parsed.targetUrl.startsWith('//')
              ? parsed.targetUrl
              : '/dashboard',
          notificationId:
            typeof parsed.notificationId === 'string' ? parsed.notificationId : '',
        };
      }
    } catch {
      const txt = event.data.text();
      if (txt) payload.body = txt.slice(0, 240);
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.notificationId || 'pratibha-pulse',
      data: {
        targetUrl: payload.targetUrl,
        notificationId: payload.notificationId,
      },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = event.notification && event.notification.data && event.notification.data.targetUrl;
  const safePath =
    typeof rawUrl === 'string' && rawUrl.startsWith('/') && !rawUrl.startsWith('//')
      ? rawUrl
      : '/dashboard';
  const absoluteUrl = new URL(safePath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          client.navigate(absoluteUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteUrl);
      }
      return undefined;
    }),
  );
});
