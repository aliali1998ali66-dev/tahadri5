self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'تحضيري — خامس أدبي';
  const options = {
    body: data.body || 'تم نشر تحديث جديد في الموقع',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    silent: true,
    tag: 'tahadri-update',
    renotify: true,
    data: { url: data.url || '/' }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});

const BOOK_BG_CACHE = 'tahadri-bg-books-v1';

self.addEventListener('backgroundfetchsuccess', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    const savedUrls = [];
    try {
      const cache = await caches.open(BOOK_BG_CACHE);
      const records = await bgFetch.matchAll();
      for (const record of records) {
        try {
          const response = await record.responseReady;
          if (response && (response.ok || response.type === 'opaque')) {
            await cache.put(record.request, response.clone());
            savedUrls.push(record.request.url);
          }
        } catch (err) {}
      }
    } catch (err) {}

    try {
      await event.updateUI({ title: 'تم تنزيل الكتاب ✓' });
    } catch (err) {}

    try {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'TAHADRI_BG_FETCH_SUCCESS',
          id: bgFetch.id,
          urls: savedUrls,
          cacheName: BOOK_BG_CACHE
        });
      }
    } catch (err) {}
  })());
});

self.addEventListener('backgroundfetchfail', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    try {
      await event.updateUI({ title: 'تعذّر إكمال تنزيل الكتاب' });
    } catch (err) {}

    try {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'TAHADRI_BG_FETCH_FAIL',
          id: bgFetch.id,
          result: bgFetch.result || 'failure',
          failureReason: bgFetch.failureReason || ''
        });
      }
    } catch (err) {}
  })());
});

self.addEventListener('backgroundfetchabort', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    try {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'TAHADRI_BG_FETCH_FAIL',
          id: bgFetch.id,
          result: 'aborted',
          failureReason: 'aborted'
        });
      }
    } catch (err) {}
  })());
});

self.addEventListener('backgroundfetchclick', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      if ('focus' in client) {
        try { await client.focus(); } catch (err) {}
        try {
          client.postMessage({
            type: 'TAHADRI_BG_FETCH_CLICK',
            id: bgFetch.id,
            result: bgFetch.result || ''
          });
        } catch (err) {}
        return;
      }
    }
    if (self.clients.openWindow) {
      const target = bgFetch.result === 'success'
        ? `/?bgfetch=${encodeURIComponent(bgFetch.id)}#booksSection`
        : '/#booksSection';
      await self.clients.openWindow(target);
    }
  })());
});

