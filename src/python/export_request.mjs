// Prints the system prompt, tools and model that /api/ChatBot sends to Claude, built by the
// app's own handler so the evaluation cannot drift from it. fetch is replaced below, so
// nothing leaves this machine and no real key or household data is read.
//
// Usage: node export_request.mjs <context.json> <YYYY-MM-DD>

import { readFileSync } from "node:fs";
import { createChatApi } from "../../api/ChatBot/_chat-api.mjs";

const [contextPath, today] = process.argv.slice(2);
const context = JSON.parse(readFileSync(contextPath, "utf8"));

const reply = (body) => ({ ok: true, status: 200, json: async () => body });
let sent;

globalThis.fetch = async (url, options) => {
  const { hostname } = new URL(url);
  if (hostname === "identitytoolkit.googleapis.com") {
    return reply({ users: [{ localId: "eval-user" }] });
  }
  if (hostname === "firestore.googleapis.com") {
    return reply({ fields: { householdId: { stringValue: "eval-household" } } });
  }
  if (hostname === "api.anthropic.com") {
    sent = { version: options.headers["anthropic-version"], body: JSON.parse(options.body) };
    return reply({ content: [], stop_reason: "end_turn" });
  }
  throw new Error(`Unexpected request to ${hostname}`);
};

const handle = createChatApi({
  ANTHROPIC_API_KEY: "not-a-real-key",
  VITE_FIREBASE_API_KEY: "not-a-real-key",
  VITE_FIREBASE_PROJECT_ID: "eval-project",
});
const result = await handle({
  method: "POST",
  authorization: "Bearer not-a-real-token",
  readBody: async () => ({ messages: [{ role: "user", content: "-" }], context, today }),
});

if (!sent) {
  console.error(`The handler never called Claude: ${JSON.stringify(result.payload)}`);
  process.exit(1);
}
const { model, max_tokens, system, tools } = sent.body;
process.stdout.write(
  JSON.stringify({ version: sent.version, model, max_tokens, system, tools }),
);
