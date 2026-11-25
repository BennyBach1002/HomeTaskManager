// Dev-only Vite middleware: /api/ChatBot for the AI chat page.
// Same handler as the Vercel function in api/ChatBot/index.js (see _chat-api.mjs).
import { loadEnv } from "vite";
import { createChatApi } from "./_chat-api.mjs";

export function readJson(req, maxLength = 200_000) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > maxLength) reject(new Error("Body too large."));
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });
  });
}

export function chatDevPlugin() {
  return {
    name: "chat-dev-api",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, [
        "ANTHROPIC_API_KEY",
        "VITE_FIREBASE_API_KEY",
      ]);
      const handle = createChatApi(env, (message) =>
        server.config.logger.error(message),
      );

      server.middlewares.use("/api/ChatBot", async (req, res) => {
        const { status, payload } = await handle({
          method: req.method,
          authorization: req.headers.authorization,
          readBody: () => readJson(req),
        });
        res.statusCode = status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(payload));
      });
    },
  };
}
