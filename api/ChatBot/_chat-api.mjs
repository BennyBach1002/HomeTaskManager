// Transport-independent /api/ChatBot handler, shared by the Vite dev middleware and the Vercel function.
// Keeps ANTHROPIC_API_KEY on the server; callers must send a Firebase ID token.

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MODEL = "claude-haiku-5-5";
const MAX_TOKENS = 1024;
const MAX_MESSAGES = 40;
const MAX_BODY_CHARS = 120_000;

class ChatApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Tools the assistant may request. The browser runs them, after the user confirms.
export const CHAT_TOOLS = [
  {
    name: "set_switches",
    description:
      "Turn one or more smart-home switches on or off. Use the switch ids from the household context. Only call this when the user asked to change a switch.",
    input_schema: {
      type: "object",
      properties: {
        changes: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              id: {
                type: "string",
                description: "Switch id from the context.",
              },
              on: { type: "boolean", description: "true = on, false = off." },
            },
            required: ["id", "on"],
          },
        },
      },
      required: ["changes"],
    },
  },
  {
    name: "create_task",
    description:
      "Create a household task. Only call this when the user asked to add a task. Never create documents.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        category: { type: "string" },
        dueDate: { type: "string", description: "YYYY-MM-DD, optional." },
        assigneeId: {
          type: "string",
          description: "Member id from the context, optional.",
        },
      },
      required: ["title"],
    },
  },
];

function buildSystemPrompt(context, today) {
  return [
    "You are the AI manager of a household management app (tasks, documents, utilities, finances, smart-home switches).",
    "Your main goal is to help the User with quick action toward household management. You have access to the household context (members, documents, tasks, expenses, smart-home switches) and can call tools to change switches or create tasks.",
    "***IMPORTANT always check the user's rule and only do action under their behalf. If the user is not allowed to do something, tell them to request admin help ( which is me Bang ). an example would be a normal user asking to toggle themselve to become an admin, Or deleting task/document User has no permission to delete item only admin***",
    "Answer questions about the household using only the context below; if the context does not contain the answer, say so instead of guessing.",
    "You can change smart-home switches (one or several) and create tasks by calling the tools. You cannot create or edit documents, expenses or members: tell the user to do those by hand in the app.",
    "Call a tool only when the user clearly asked for that action. The user is shown the action and must confirm it before it runs.",
    "Reply in the language the user writes in. Be brief. Amounts are in VND.",
    `Today is ${today}.`,
    "",
    "Household context (JSON):",
    JSON.stringify(context ?? {}),
  ].join("\n");
}

// Checks the Firebase ID token with the Identity Toolkit REST API (no Admin SDK needed).
async function requireFirebaseUser(authorization, apiKey) {
  const idToken = /^Bearer (.+)$/.exec(authorization || "")?.[1];
  if (!idToken) {
    throw new ChatApiError(
      "unauthenticated",
      "The request has no Firebase sign-in token. Sign in again.",
      401,
    );
  }
  let res;
  try {
    res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      },
    );
  } catch (err) {
    throw new ChatApiError(
      "auth-check-failed",
      `Could not reach Firebase to verify the sign-in (${err.message}).`,
      503,
    );
  }
  const uid = res.ok ? (await res.json()).users?.[0]?.localId : null;
  if (!uid) {
    throw new ChatApiError(
      "unauthenticated",
      `Firebase rejected the sign-in token (HTTP ${res.status}). Sign in again.`,
      401,
    );
  }
  return uid;
}

function validateMessages(messages) {
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > MAX_MESSAGES ||
    messages.some(
      (m) =>
        !["user", "assistant"].includes(m?.role) ||
        (typeof m.content !== "string" && !Array.isArray(m.content)),
    )
  ) {
    throw new ChatApiError("bad-request", "Invalid messages.", 400);
  }
}

// A thinking block is signed against the system prompt it was made with. This server
// rebuilds the system prompt every turn (today's date, the live household snapshot), so
// every replayed block would fail Claude's conversation check with a 400. Replay only
// the text and tool_use blocks.
export function stripThinking(messages) {
  return messages
    .map((message) =>
      Array.isArray(message.content)
        ? {
            ...message,
            content: message.content.filter(
              (block) =>
                block?.type !== "thinking" && block?.type !== "redacted_thinking",
            ),
          }
        : message,
    )
    .filter((message) => message.content.length > 0);
}

// env: ANTHROPIC_API_KEY, VITE_FIREBASE_API_KEY
export function createChatApi(env, log = console.error) {
  // request: { method, authorization, readBody: () => Promise<object> }
  return async function handle({ method, authorization, readBody }) {
    try {
      if (method !== "POST") {
        throw new ChatApiError("not-found", "Use POST /api/ChatBot.", 404);
      }
      const missing = ["ANTHROPIC_API_KEY", "VITE_FIREBASE_API_KEY"].filter(
        (name) => !env[name],
      );
      if (missing.length) {
        throw new ChatApiError(
          "not-configured",
          `The server is missing environment variables: ${missing.join(", ")}.`,
          503,
        );
      }
      await requireFirebaseUser(authorization, env.VITE_FIREBASE_API_KEY);

      const body = await readBody();
      if (JSON.stringify(body).length > MAX_BODY_CHARS) {
        throw new ChatApiError("bad-request", "Request too large.", 413);
      }
      validateMessages(body.messages);

      let res;
      try {
        res = await fetch(ANTHROPIC_URL, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": env.ANTHROPIC_API_KEY,
            "anthropic-version": ANTHROPIC_VERSION,
          },
          body: JSON.stringify({
            model: MODEL,
            max_tokens: MAX_TOKENS,
            system: buildSystemPrompt(
              body.context,
              new Date().toISOString().slice(0, 10),
            ),
            tools: CHAT_TOOLS,
            messages: stripThinking(body.messages),
          }),
        });
      } catch (err) {
        throw new ChatApiError(
          "upstream-unreachable",
          `Could not reach the Claude API (${err.message}).`,
          502,
        );
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        // The Claude error message carries no secrets, so pass it on.
        throw new ChatApiError(
          "upstream-error",
          data?.error?.message ?? `The Claude API answered HTTP ${res.status}.`,
          502,
        );
      }

      const blocks = data.content ?? [];
      return {
        status: 200,
        payload: {
          blocks,
          text: blocks
            .filter((b) => b.type === "text")
            .map((b) => b.text)
            .join("\n")
            .trim(),
          toolUses: blocks
            .filter((b) => b.type === "tool_use")
            .map(({ id, name, input }) => ({ id, name, input })),
        },
      };
    } catch (err) {
      const known = err instanceof ChatApiError;
      if (!known) log(`[chat] ${err.message}`);
      return {
        status: known ? err.status : 500,
        payload: {
          code: known ? err.code : "chat-error",
          error: known ? err.message : "The chat request failed.",
        },
      };
    }
  };
}

// Adapter for a Vercel Node function.
export function vercelHandler() {
  let handle;
  return async (req, res) => {
    handle ??= createChatApi(process.env);
    const { status, payload } = await handle({
      method: req.method,
      authorization: req.headers.authorization,
      readBody: async () =>
        typeof req.body === "string"
          ? JSON.parse(req.body || "{}")
          : (req.body ?? {}),
    });
    res.setHeader("Cache-Control", "no-store");
    res.status(status).json(payload);
  };
}
