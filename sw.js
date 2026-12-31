const SW_SUPABASE_URL = 'https://jgaphrwdhfyfnmfwzktz.supabase.co';
const SW_SUPABASE_KEY = 'sb_publishable_KkNeg4NnGPale7cl6hyOZg_UcO66nJ8';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function buildNotificationOptions(data) {
  const isChat = Boolean(data && (data.type === 'chat' || data.sender_handle || data.room_key));
  if (isChat) {
    const senderHandle = String(data.sender_handle || '').trim();
    const roomKey = String(data.room_key || '').trim();
    const receiverHandle = String(data.receiver_handle || '').trim();
    const openUrl = data.url || (senderHandle ? '/?open_chat=' + encodeURIComponent(senderHandle) : '/');
    return {
      isChat: true,
      title: data.title || (senderHandle ? 'رسالة جديدة من @' + senderHandle : 'رسالة جديدة — تحضيري'),
      options: {
        body: data.body || 'لديك رسالة جديدة',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        silent: false,
        requireInteraction: true,
        tag: 'tahadri-chat-' + (roomKey || senderHandle || 'msg'),
        renotify: true,
        vibrate: [180, 80, 180],
        actions: [
          { action: 'reply', type: 'text', title: 'رد', placeholder: 'اكتب ردك هنا...' },
          { action: 'dismiss', title: 'إغلاق' }
        ],
        data: {
          type: 'chat',
          url: openUrl,
          room_key: roomKey,
          sender_handle: senderHandle,
          receiver_handle: receiverHandle,
          message_id: data.message_id || null
        }
      }
    };
  }
  return {
    isChat: false,
    title: (data && data.title) || 'تحضيري — خامس أدبي',
    options: {
      body: (data && data.body) || 'تم نشر تحديث جديد في الموقع',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      silent: true,
      tag: 'tahadri-update',
      renotify: true,
      data: { url: (data && data.url) || '/' }
    }
  };
}

async function showNotificationSafe(title, options) {
  try {
    await self.registration.showNotification(title, options);
  } catch (err) {
    // Fallback for browsers that do not support inline text-reply actions
    const fallbackOpts = Object.assign({}, options);
    if (Array.isArray(options.actions)) {
      fallbackOpts.actions = options.actions.map((a) => ({ action: a.action, title: a.title }));
    }
    try {
      await self.registration.showNotification(title, fallbackOpts);
    } catch (_) {
      delete fallbackOpts.actions;
      await self.registration.showNotification(title, fallbackOpts);
    }
  }
}

async function sendInlineChatReply(notifData, replyText) {
  const cleanReply = String(replyText || '').trim();
  const originalSender = String((notifData && notifData.sender_handle) || '').trim().replace(/^@+/, '').toLowerCase();
  const originalReceiver = String((notifData && notifData.receiver_handle) || '').trim().replace(/^@+/, '').toLowerCase();
  if (!cleanReply || !originalSender || !originalReceiver) {
    return { ok: false, reason: 'missing-data' };
  }
  const roomKey = String((notifData && notifData.room_key) || '').trim()
    || [originalSender, originalReceiver].sort().join('__');

  const payload = {
    room_key: roomKey,
    sender_handle: originalReceiver,
    receiver_handle: originalSender,
    body: cleanReply,
    file_url: null,
    file_name: null,
    file_type: null,
    read_at: null,
    deleted_for: [],
    expires_at: null
  };

  try {
    const res = await fetch(SW_SUPABASE_URL + '/rest/v1/chat_messages', {
      method: 'POST',
      headers: {
        'apikey': SW_SUPABASE_KEY,
        'Authorization': 'Bearer ' + SW_SUPABASE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) return { ok: false, status: res.status };
    const rows = await res.json().catch(() => []);
    const inserted = Array.isArray(rows) && rows[0] ? rows[0] : null;
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of clients) {
      c.postMessage({ type: 'chat-reply-sent', room_key: roomKey, message: inserted });
    }
    return { ok: true, message: inserted };
  } catch (err) {
    return { ok: false, reason: 'network' };
  }
}

async function openOrFocusChat(targetUrl, notifData) {
  const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clientList) {
    if ('focus' in client) {
      await client.focus();
      if (notifData && notifData.type === 'chat') {
        client.postMessage({
          type: 'open-chat-room',
          sender_handle: notifData.sender_handle || '',
          room_key: notifData.room_key || ''
        });
      }
      return;
    }
  }
  if (self.clients.openWindow) {
    await self.clients.openWindow(targetUrl || '/');
  }
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }
  const built = buildNotificationOptions(data);
  event.waitUntil(showNotificationSafe(built.title, built.options));
});

self.addEventListener('notificationclick', (event) => {
  const notif = event.notification;
  const data = (notif && notif.data) || {};
  const action = event.action || '';
  const targetUrl = data.url || '/';

  if (action === 'dismiss') {
    notif.close();
    return;
  }

  if (action === 'reply' && data.type === 'chat') {
    const replyText = String(event.reply || '').trim();
    if (!replyText) {
      notif.close();
      event.waitUntil(openOrFocusChat(targetUrl, data));
      return;
    }
    event.waitUntil(
      sendInlineChatReply(data, replyText).then(async (res) => {
        if (res && res.ok) {
          notif.close();
          await showNotificationSafe('تم إرسال ردك', {
            body: replyText.length > 90 ? replyText.slice(0, 90) + '…' : replyText,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            silent: true,
            tag: 'tahadri-chat-reply-ok',
            renotify: false,
            data: { type: 'chat', url: targetUrl, sender_handle: data.sender_handle, room_key: data.room_key }
          });
        } else {
          notif.close();
          await openOrFocusChat(targetUrl, data);
        }
      })
    );
    return;
  }

  notif.close();
  event.waitUntil(openOrFocusChat(targetUrl, data));
});
