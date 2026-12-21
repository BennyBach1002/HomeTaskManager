// Chat backend: talks to /api/ChatBot, which keeps the Claude API key on the server.

import { i18n } from "../../i18n.js";
import { auth } from "../firebase/client";
import { todayDateOnly } from "../finance/dates";

// The slice keeps simple messages; this turns them into Claude API messages.
// Assistant turns keep their raw `blocks` (text + tool_use), and the user turn that
// answers a tool call carries `toolResults`.
function toApiMessages(messages) {
  return messages
    .map((message) => {
      if (message.toolResults) {
        return {
          role: "user",
          content: message.toolResults.map((result) => ({
            type: "tool_result",
            tool_use_id: result.toolUseId,
            content: result.content,
            is_error: Boolean(result.isError),
          })),
        };
      }
      if (message.role === "assistant" && message.blocks?.length) {
        return { role: "assistant", content: message.blocks };
      }
      return { role: message.role, content: message.content };
    })
    .filter((message) => message.content.length > 0);
}

// The server refuses more than 40 messages or 120,000 characters, context included.
export const MAX_SENT_MESSAGES = 40;
export const MAX_SENT_CHARS = 80_000;

// Drops the oldest turns. The cut is always at something the user typed, so a tool
// call is never separated from its result. The latest turn is sent even if too big.
export function trimHistory(messages) {
  const starts = messages
    .map((message, index) =>
      message.role === "user" && typeof message.content === "string" ? index : -1,
    )
    .filter((index) => index >= 0);
  const fits = (start) => {
    const kept = messages.slice(start);
    return kept.length <= MAX_SENT_MESSAGES && JSON.stringify(kept).length <= MAX_SENT_CHARS;
  };
  return messages.slice(starts.find(fits) ?? starts.at(-1) ?? 0);
}

async function post(body) {
  let response;
  try {
    // The server only answers signed-in users.
    const idToken = await auth.currentUser?.getIdToken();
    response = await fetch("/api/ChatBot", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(idToken && { Authorization: `Bearer ${idToken}` }),
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(`Can't reach /api/ChatBot (${err.message}).`, { cause: err });
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Not JSON: the route does not exist here (for example a static preview).
  }
  // The API also answers 502, with JSON, when Claude fails. Without JSON it is nginx: no service.
  if (!data && (response.status === 502 || response.status === 504)) {
    throw new Error(i18n.t("chat.serviceDown"));
  }
  if (!data) {
    throw new Error(
      `/api/ChatBot answered HTTP ${response.status} without JSON. The endpoint is probably not deployed here.`,
    );
  }
  if (data.code === "reply-truncated") {
    throw new Error(i18n.t("chat.replyTruncated"));
  }
  if (!response.ok) {
    throw new Error(data.error ?? `/api/ChatBot answered HTTP ${response.status}.`);
  }
  return data;
}

// `messages` is the slice conversation; `context` the household snapshot.
// Resolves to { role: 'assistant', content, blocks, toolUses }.
export async function sendMessage(messages, context) {
  const { text, blocks, toolUses } = await post({
    messages: trimHistory(toApiMessages(messages)),
    context,
    // The server runs on UTC and cannot know the household's calendar day.
    today: todayDateOnly(),
  });
  return { role: "assistant", content: text, blocks, toolUses };
}
