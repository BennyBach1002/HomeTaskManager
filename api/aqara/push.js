// Receives Aqara HTTP message push (spec_report). Step 1: log only, so a real push can be inspected in the
// Vercel function logs before anything is written to Firestore. Aqara needs {"code":0} back or it may
// suspend pushing. The `token` header is a live access token, so it is never logged.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Aqara's address check may use GET or HEAD, so anything but a message answers {"code":0} too.
  if (req.method !== 'POST') {
    console.log(`[aqara-push] ${req.method} check`);
    res.status(200).json({ code: 0 });
    return;
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {});
    const { token, ...headers } = req.headers;
    console.log('[aqara-push]', JSON.stringify({ hasToken: Boolean(token), headers: { time: headers.time, nonce: headers.nonce, sign: headers.sign }, body }));
  } catch (err) {
    console.log(`[aqara-push] could not read body: ${err.message}`);
  }
  res.status(200).json({ code: 0 });
}
