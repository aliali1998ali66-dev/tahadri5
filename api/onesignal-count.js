module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;
  const appId = process.env.ONESIGNAL_APP_ID || '4e188016-5873-45fe-994f-af25eb4c2d97';
  if (!apiKey) {
    return res.status(200).json({ configured: false, count: null });
  }
  try {
    const resp = await fetch(`https://api.onesignal.com/apps/${appId}`, {
      method: 'GET',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    if (!resp.ok) {
      return res.status(200).json({ configured: true, count: null, error: `HTTP ${resp.status}` });
    }
    const data = await resp.json();
    const count = typeof data.messageable_players === 'number'
      ? data.messageable_players
      : (typeof data.players === 'number' ? data.players : null);
    return res.status(200).json({
      configured: true,
      count,
      total: typeof data.players === 'number' ? data.players : count
    });
  } catch (e) {
    return res.status(200).json({ configured: true, count: null, error: 'fetch_failed' });
  }
};
