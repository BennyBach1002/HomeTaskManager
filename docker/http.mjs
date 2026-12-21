// Request helpers shared by the app server and the scan server.
const MAX_BODY_BYTES = 4_500_000; // Vercel's request limit.

export function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

export async function runFunction(handler, req, res) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return sendJson(res, 413, { error: "Request too large." });
    chunks.push(chunk);
  }
  // The functions were written for Vercel, which adds these three.
  req.body = Buffer.concat(chunks).toString();
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (payload) => sendJson(res, res.statusCode, payload);
  await handler(req, res);
}
