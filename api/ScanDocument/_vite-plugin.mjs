// Dev-only Vite middleware: /api/ScanDocument for photo scanning.
// Same handler as the Vercel function in api/ScanDocument/index.js (see _scan-api.mjs).
import { loadEnv } from "vite";
import { SERVER_ENV } from "../ChatBot/_chat-api.mjs";
import { readJson } from "../ChatBot/_vite-plugin.mjs";
import { createScanApi, MAX_BODY_CHARS } from "./_scan-api.mjs";

export function scanDevPlugin() {
  return {
    name: "scan-dev-api",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, SERVER_ENV);
      const handle = createScanApi(env, (message) => server.config.logger.error(message));

      server.middlewares.use("/api/ScanDocument", async (req, res) => {
        const { status, payload } = await handle({
          method: req.method,
          authorization: req.headers.authorization,
          readBody: () => readJson(req, MAX_BODY_CHARS),
        });
        res.statusCode = status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(payload));
      });
    },
  };
}
