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

const BOOK_BG_CACHE = 'tahadri-books-downloads-v1';

function getCachedBookKey(jobId) {
  return `/__tahadri_cached_book__/${encodeURIComponent(String(jobId || ''))}`;
}

async function notifyAllBookClients(payload) {
  try {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      try { client.postMessage(payload); } catch (err) {}
    }
  } catch (err) {}
}

self.addEventListener('backgroundfetchsuccess', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    const savedUrls = [];
    const cacheKey = getCachedBookKey(bgFetch.id);
    try {
      const cache = await caches.open(BOOK_BG_CACHE);
      const records = await bgFetch.matchAll();
      for (const record of records) {
        try {
          const response = await record.responseReady;
          if (response && (response.ok || response.type === 'opaque')) {
            // حفظ فوري بمفتاح ثابت مرتبط بـ jobId + بالرابط الأصلي لضمان عدم ضياع الكتاب
            await cache.put(cacheKey, response.clone());
            try { await cache.put(record.request, response.clone()); } catch (err) {}
            savedUrls.push(record.request.url);
            break;
          }
        } catch (err) {}
      }
    } catch (err) {}

    try {
      await event.updateUI({ title: 'اكتمل تنزيل الكتاب ✓ — اضغط للحفظ' });
    } catch (err) {}

    await notifyAllBookClients({
      type: 'TAHADRI_BG_FETCH_SUCCESS',
      id: bgFetch.id,
      cacheKey,
      urls: savedUrls,
      cacheName: BOOK_BG_CACHE
    });
  })());
});

self.addEventListener('backgroundfetchfail', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    try {
      await event.updateUI({ title: 'تعذّر إكمال تنزيل الكتاب — اضغط لإعادة المحاولة' });
    } catch (err) {}

    await notifyAllBookClients({
      type: 'TAHADRI_BG_FETCH_FAIL',
      id: bgFetch.id,
      result: bgFetch.result || 'failure',
      failureReason: bgFetch.failureReason || 'failure'
    });
  })());
});

self.addEventListener('backgroundfetchabort', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    try {
      await event.updateUI({ title: 'تم إلغاء تنزيل الكتاب' });
    } catch (err) {}

    await notifyAllBookClients({
      type: 'TAHADRI_BG_FETCH_FAIL',
      id: bgFetch.id,
      result: 'aborted',
      failureReason: 'aborted'
    });
  })());
});

self.addEventListener('backgroundfetchclick', (event) => {
  const bgFetch = event.registration;
  event.waitUntil((async () => {
    const cacheKey = getCachedBookKey(bgFetch.id);
    const isSuccess = bgFetch.result === 'success';
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      if ('focus' in client) {
        try { await client.focus(); } catch (err) {}
        try {
          client.postMessage({
            type: 'TAHADRI_BG_FETCH_CLICK',
            id: bgFetch.id,
            cacheKey,
            cacheName: BOOK_BG_CACHE,
            result: bgFetch.result || '',
            failureReason: bgFetch.failureReason || ''
          });
        } catch (err) {}
        return;
      }
    }
    if (self.clients.openWindow) {
      const target = isSuccess
        ? `/?save_cached_book=${encodeURIComponent(bgFetch.id)}#booksSection`
        : '/#booksSection';
      await self.clients.openWindow(target);
    }
  })());
});


