// The scanning service: one route, and only the code it needs.
import http from "node:http";
import { pathToFileURL } from "node:url";
import scan from "../api/ScanDocument/index.js";
import { runFunction, sendJson } from "./http.mjs";

export function createScanServer() {
  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://localhost");
      if (pathname === "/api/ScanDocument") await runFunction(scan, req, res);
      else sendJson(res, 404, { error: "Not found." });
    } catch (err) {
      console.error(`[scan] ${err.message}`);
      if (!res.headersSent) sendJson(res, 500, { error: "Server error." });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  createScanServer().listen(3010, () => console.log("Scan service on port 3010"));
}
