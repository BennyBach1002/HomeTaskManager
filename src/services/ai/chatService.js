// Chat backend: talks to /api/ChatBot, which keeps the Claude API key on the server.

import { auth } from "../firebase/client";

// The slice keeps simple messages; this turns them into Claude API messages.
// Assistant turns keep their raw `blocks` (text + tool_use), and the user turn that
// answers a tool call carries `toolResults`.
export function toApiMessages(messages) {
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
  if (!data) {
    throw new Error(
      `/api/ChatBot answered HTTP ${response.status} without JSON. The endpoint is probably not deployed here.`,
    );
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
    messages: toApiMessages(messages),
    context,
  });
  return { role: "assistant", content: text, blocks, toolUses };
}
