// Stub chat backend. No network call and no API key.
// To plug in the Claude API later, replace the body of `requestReply` and keep
// the `sendMessage(messages)` signature and return shape unchanged.

const STUB_DELAY_MS = 600;

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Replace this with a real call (e.g. a server endpoint that proxies the Claude
// API). `messages` is the full conversation: `{ role, content }[]`.
async function requestReply(messages) {
  await wait(STUB_DELAY_MS);
  const lastUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === "user");
  return `AI chat is not connected yet. You said: "${lastUserMessage?.content ?? ""}"`;
}

export async function sendMessage(messages) {
  const content = await requestReply(messages);
  return { role: "assistant", content };
}
