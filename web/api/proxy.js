// Same-origin proxy to the JRVEIS backend, so the browser never hits CORS.
// Set JRVEIS_BACKEND_URL in Vercel project env (e.g. https://backend.example.com).
// Without it, returns 503 and the UI honestly shows "not connected".
export default async function handler(req, res) {
  const base = (process.env.JRVEIS_BACKEND_URL || '').replace(/\/$/, '');
  if (!base) {
    return res.status(503).json({ error: 'JRVEIS_BACKEND_URL is not configured on Vercel yet' });
  }
  const path = (req.query.path || '').toString();
  const url = `${base}/${path}`;
  const headers = { 'Content-Type': 'application/json' };
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  try {
    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body || {}),
    });
    const text = await upstream.text();
    res.status(upstream.status);
    try { return res.json(JSON.parse(text)); } catch { return res.send(text); }
  } catch (e) {
    return res.status(502).json({ error: 'Backend unreachable: ' + e.message });
  }
}
