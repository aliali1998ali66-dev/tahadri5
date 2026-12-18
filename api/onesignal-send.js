module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  const appId = process.env.ONESIGNAL_APP_ID || '4e188016-5873-45fe-994f-af25eb4c2d97';
  const expectedPin = process.env.OWNER_PIN || '';
  if (!apiKey) {
    return res.status(200).json({ ok: false, error: 'missing_api_key' });
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const message = String(body.message || '').trim();
    const title = String(body.title || 'تحضيري — خامس أدبي').trim();
    const pin = String(body.pin || '').trim();
    if (!message) {
      return res.status(400).json({ ok: false, error: 'empty_message' });
    }
    if (expectedPin && pin !== expectedPin) {
      return res.status(403).json({ ok: false, error: 'invalid_pin' });
    }
    const resp = await fetch('https://api.onesignal.com/notifications', {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        app_id: appId,
        target_channel: 'push',
        included_segments: ['Total Subscriptions'],
        headings: { en: title, ar: title },
        contents: { en: message, ar: message },
        url: 'https://tahadri5.vercel.app/'
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return res.status(200).json({ ok: false, status: resp.status, error: data.errors || 'onesignal_error' });
    }
    return res.status(200).json({
      ok: true,
      id: data.id || null,
      recipients: typeof data.recipients === 'number' ? data.recipients : null
    });
  } catch (e) {
    return res.status(200).json({ ok: false, error: 'send_failed' });
  }
};
