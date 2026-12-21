// Does Vercel's two jobs inside the container: serves the built app and runs the api/ functions.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import chat from "../api/ChatBot/index.js";
import push from "../api/aqara/push.js";
import switches from "../api/aqara/switches.js";
import toggle from "../api/aqara/switches/toggle.js";
import { runFunction, sendJson } from "./http.mjs";

// Chat runs in its own container (SERVICE=chat). Scanning has its own image: see scan-server.mjs.
const CHAT_ROUTES = { "/api/ChatBot": chat };
const APP_ROUTES = {
  "/api/aqara/push": push,
  "/api/aqara/switches": switches,
  "/api/aqara/switches/toggle": toggle,
};
const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
};
async function serveFile(dist, pathname, res) {
  let file = resolve(dist, `.${decodeURIComponent(pathname)}`);
  // Anything outside dist, or not a file, is an app route: React Router reads it from index.html.
  const found = file.startsWith(dist + sep) && (await stat(file).catch(() => null))?.isFile();
  if (!found) file = join(dist, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file)
    .on("error", () => res.destroy())
    .pipe(res);
}

export function createServer(dist = resolve("dist"), service = process.env.SERVICE) {
  const routes = service === "chat" ? CHAT_ROUTES : APP_ROUTES;
  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      if (routes[pathname]) await runFunction(routes[pathname], req, res);
      else if (service || pathname.startsWith("/api/")) sendJson(res, 404, { error: "Not found." });
      else await serveFile(dist, pathname, res);
    } catch (err) {
      console.error(`[server] ${err.message}`);
      if (!res.headersSent) sendJson(res, 500, { error: "Server error." });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  createServer().listen(3010, () => console.log("Listening on port 3010"));
}
