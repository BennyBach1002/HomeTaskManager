// Transport-independent /api/ChatBot handler, shared by the Vite dev middleware and the Vercel function.
// Keeps ANTHROPIC_API_KEY on the server; callers must send a Firebase ID token.

import { LANGUAGES, THEMES } from "../../src/data/appPreferences.js";
import { DOCUMENT_CATEGORIES } from "../../src/services/documents/categories.js";
import { FINANCE_CATEGORIES } from "../../src/services/finance/categories.js";

// Same values as BILLING_CYCLES in src/services/finance/bills.js, which Node cannot import.
// A test keeps the two lists equal.
export const BILLING_CYCLE_VALUES = ["monthly", "quarterly", "yearly", "one-time"];
export const TASK_STATUSES = ["pending", "completed"];

const ANTHROPIC_URL ="https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2026-10-21";
const MODEL = "claude-haiku-5-5";
// Hidden thinking and every tool call in one reply share this ceiling.
const MAX_TOKENS = 16_000;
const MAX_MESSAGES = 40;
const MAX_BODY_CHARS = 120_000;

export class ChatApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const DATE = { type: "string", description: "YYYY-MM-DD, optional." };
const MONTH = { type: "string", description: "YYYY-MM." };
const searchText = (where) => ({
  type: "string",
  description: `Words that must all appear in ${where}. Case and accents are ignored.`,
});

// Read-only. The browser runs them at once, without asking the user (queryTools.js).
const SEARCH_TOOLS = [
  {
    name: "search_tasks",
    description:
      "Search all household tasks. Returns the total number of matches and the first of them, with ids.",
    input_schema: {
      type: "object",
      properties: {
        text: searchText("the title, description or category"),
        status: { type: "string", enum: TASK_STATUSES, description: "pending = every open task." },
        assigneeId: { type: "string", description: 'Member id, or "none" for unassigned tasks.' },
        category: { type: "string" },
        dueFrom: DATE,
        dueTo: DATE,
      },
    },
  },
  {
    name: "search_documents",
    description:
      "Search all household documents (bills, insurance, warranties). Returns details such as provider, reference number and renewal date, with ids.",
    input_schema: {
      type: "object",
      properties: {
        text: searchText("the title, provider, reference number or notes"),
        category: { type: "string", enum: DOCUMENT_CATEGORIES.map(([key]) => key) },
        unpaidOnly: {
          type: "boolean",
          description: "Only bills that can still be paid. Recurring bills always count.",
        },
        dueFrom: DATE,
        dueTo: DATE,
      },
    },
  },
  {
    name: "search_expenses",
    description:
      "Search all recorded expenses, newest first. totalAmount covers every match.",
    input_schema: {
      type: "object",
      properties: {
        text: searchText("the note or category"),
        category: { type: "string", enum: FINANCE_CATEGORIES.map((c) => c.value) },
        paidBy: { type: "string", description: "Member id." },
        paidFrom: DATE,
        paidTo: DATE,
      },
    },
  },
  {
    name: "summarize_spending",
    description:
      "Spending totals in VND per month and per category. Use it for any total instead of adding amounts yourself.",
    input_schema: {
      type: "object",
      properties: {
        fromMonth: MONTH,
        toMonth: { type: "string", description: "YYYY-MM, same as fromMonth if not given." },
        view: {
          type: "string",
          enum: ["cash", "spread"],
          description:
            "cash (default) = in the month paid. spread = split over the months the payment covers.",
        },
      },
      required: ["fromMonth"],
    },
  },
];

// Tools the assistant may request. The browser runs them; changes wait for the user to confirm.
export const CHAT_TOOLS = [
  ...SEARCH_TOOLS,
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
      "Create a household task. Only call this when the user asked to add a task.Please Distance between creating documents and tasks.",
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
  {
    name: "update_task",
    description:
      "Change an existing task: title, description, category, due date, estimated cost, assignee, or whether it is done. Use the task id from the context and send only the fields the user asked to change. Only call this when the user asked to change a task.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Task id from the context." },
        title: { type: "string" },
        description: { type: "string" },
        category: { type: "string" },
        dueDate: {
          type: ["string", "null"],
          description: "YYYY-MM-DD, or null to remove the due date.",
        },
        estimatedCost: {
          type: ["number", "null"],
          description: "Amount in VND, or null to remove it.",
        },
        assigneeId: {
          type: ["string", "null"],
          description: "Member id from the context, or null to unassign.",
        },
        status: {
          type: "string",
          enum: TASK_STATUSES,
          description: "completed = done, pending = open again.",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "delete_task",
    description:
      "Permanently delete a task. Use the task id from the context. Only call this when the user clearly asked to delete that task.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Task id from the context." },
      },
      required: ["id"],
    },
  },
  {
    name: "create_document",
    description:
      "Create a household document record (a bill, insurance, warranty and so on) from text details. It cannot attach images or files. To create a document from a photo, tell the user to tap the camera button next to the message box. Only call this when the user asked to add a document. Never use it to create a task.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        category: { type: "string", enum: DOCUMENT_CATEGORIES.map(([key]) => key) },
        provider: { type: "string", description: "Company or issuer, optional." },
        referenceNumber: { type: "string", description: "Account or policy number, optional." },
        amount: { type: "number", description: "Amount in VND, optional." },
        billingCycle: { type: "string", enum: BILLING_CYCLE_VALUES, description: "Optional, one-time if not given." },
        dueDate: { type: "string", description: "YYYY-MM-DD, optional." },
        renewalDate: { type: "string", description: "YYYY-MM-DD, optional." },
        isPaid: { type: "boolean", description: "true if it is already paid, optional." },
        description: { type: "string" },
        responsibleMemberId: {
          type: "string",
          description: "Member id from the context, optional.",
        },
      },
      required: ["title", "category"],
    },
  },
  {
    name: "delete_document",
    description:
      "Permanently delete a document and its images. Use the document id from the context. Only call this when the user clearly asked to delete that document.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Document id from the context." },
      },
      required: ["id"],
    },
  },
  {
    name: "set_language",
    description:
      "Change the language of the app for this user. Only call this when the user asked to change the app language. This does not change the language you reply in.",
    input_schema: {
      type: "object",
      properties: {
        language: {
          type: "string",
          enum: LANGUAGES,
          description: "en = English, vi = Vietnamese, zh-CN = Simplified Chinese.",
        },
      },
      required: ["language"],
    },
  },
  {
    name: "set_theme",
    description:
      "Change the color theme of the app for this user. Only call this when the user asked to change the theme, or for dark or light mode (light = light mode, dark or black = dark mode).",
    input_schema: {
      type: "object",
      properties: {
        theme: { type: "string", enum: THEMES },
      },
      required: ["theme"],
    },
  },
];

function buildSystemPrompt(context, today) {
  return [
    "You are the AI manager of a household management app (tasks, documents, utilities, finances, smart-home switches).",
    "Your main goal is to help the User with quick action toward household management. You have access to the household context (members, documents, tasks, expenses, smart-home switches) and can call tools to change switches or create tasks.",
    "Answer questions about the household using only the context below and search results; if neither contains the answer, say so instead of guessing.",
    "The context below is only part of the data. Search before saying something does not exist or when you need details it lacks, and use summarize_spending for totals. When a result's total is larger than shown, say the list is partial.",
    "You can change smart-home switches (one or several), create, update and delete tasks, create and delete documents (text details only; to create one from a photo, the user taps the camera button next to the message box), and change the app language and theme for the current user by calling the tools. Language and theme are personal settings of the current user, not household data. You cannot edit documents, expenses or members: tell the user to do those by hand in the app. If a tool result says the user is not allowed to do something, tell them to ask an admin and do not try another way around it.",
    "Search tools only read, so use them whenever they help. Call a tool that changes something only when the user clearly asked for that action. The user is shown the change and must confirm it before it runs.",
    "Reply in the language the user writes in. Be brief. Amounts are in VND.",
    "The app shows your reply as plain text, so do not use Markdown: no asterisks for bold or italics, no headings and no tables. For a list, put each item on its own line starting with a hyphen.",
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
  return { uid, idToken };
}

// The chat and scan routes spend Claude API credit, so only a household member may call
// them. Reads users/{uid} through the Firestore REST API with the caller's own ID token,
// as IoT/aqara-firestore.mjs does.
export async function requireHouseholdMember(authorization, env) {
  const { uid, idToken } = await requireFirebaseUser(
    authorization,
    env.VITE_FIREBASE_API_KEY,
  );
  let res;
  try {
    res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.VITE_FIREBASE_PROJECT_ID)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
      { headers: { Authorization: `Bearer ${idToken}` } },
    );
  } catch (err) {
    throw new ChatApiError(
      "profile-check-failed",
      `Could not reach Firestore to read your profile (${err.message}).`,
      503,
    );
  }
  if (!res.ok && res.status !== 404) {
    throw new ChatApiError(
      "profile-check-failed",
      `Firestore answered HTTP ${res.status} when reading your profile.`,
      503,
    );
  }
  const householdId = res.ok
    ? (await res.json()).fields?.householdId?.stringValue
    : null;
  if (!householdId) {
    throw new ChatApiError(
      "no-household",
      "Your account is not in a household yet. Ask an admin to add you.",
      403,
    );
  }
  return { uid, householdId };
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

// The browser's calendar day goes into the system prompt, so only a real date within a
// day of the server's is used. No time zone is further than that from UTC.
function promptDate(today, now = new Date()) {
  const serverDay = now.toISOString().slice(0, 10);
  if (typeof today !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return serverDay;
  const time = Date.parse(`${today}T00:00:00Z`);
  const isRealDay = !Number.isNaN(time) && new Date(time).toISOString().startsWith(today);
  const daysApart = Math.abs(time - Date.parse(`${serverDay}T00:00:00Z`)) / 86_400_000;
  return isRealDay && daysApart <= 1 ? today : serverDay;
}

// The variables the chat and scan routes read, here and in their Vite dev plugins.
export const SERVER_ENV = [
  "ANTHROPIC_API_KEY",
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_PROJECT_ID",
];

// env: SERVER_ENV
export function createChatApi(env, log = console.error) {
  // request: { method, authorization, readBody: () => Promise<object> }
  return async function handle({ method, authorization, readBody }) {
    try {
      if (method !== "POST") {
        throw new ChatApiError("not-found", "Use POST /api/ChatBot.", 404);
      }
      const missing = SERVER_ENV.filter((name) => !env[name]);
      if (missing.length) {
        throw new ChatApiError(
          "not-configured",
          `The server is missing environment variables: ${missing.join(", ")}.`,
          503,
        );
      }
      await requireHouseholdMember(authorization, env);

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
            system: buildSystemPrompt(body.context, promptDate(body.today)),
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

      // A cut-off reply can hold a half-written tool call, so none of it is passed on.
      if (["max_tokens", "model_context_window_exceeded"].includes(data.stop_reason)) {
        throw new ChatApiError(
          "reply-truncated",
          "The reply was cut off, so nothing in it was run. Ask for fewer things at once.",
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
