import { afterEach, describe, expect, it, vi } from "vitest";
import { createChatApi } from "../_chat-api.mjs";

const env = { ANTHROPIC_API_KEY: "test-key", VITE_FIREBASE_API_KEY: "test-fb" };

function mockFetch() {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init) => {
      calls.push({ url: String(url), body: JSON.parse(init.body) });
      const json = String(url).includes("identitytoolkit")
        ? { users: [{ localId: "uid-1" }] }
        : { content: [{ type: "text", text: "ok" }] };
      return { ok: true, status: 200, json: async () => json };
    }),
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("/api/ChatBot", () => {
  it("does not replay thinking blocks, whose signature breaks when the system prompt changes", async () => {
    const calls = mockFetch();
    const handle = createChatApi(env, () => {});

    const { status } = await handle({
      method: "POST",
      authorization: "Bearer token",
      readBody: async () => ({
        context: { tasks: [] },
        messages: [
          { role: "user", content: "hi" },
          {
            role: "assistant",
            content: [
              { type: "thinking", thinking: "", signature: "sig" },
              { type: "redacted_thinking", data: "x" },
              { type: "text", text: "hello" },
            ],
          },
          { role: "user", content: "and now?" },
        ],
      }),
    });

    expect(status).toBe(200);
    const sent = calls.find((c) => c.url.includes("anthropic.com")).body;
    expect(sent.messages[1].content).toEqual([{ type: "text", text: "hello" }]);
  });

  it("drops an assistant turn that held only thinking", async () => {
    const calls = mockFetch();
    const handle = createChatApi(env, () => {});

    await handle({
      method: "POST",
      authorization: "Bearer token",
      readBody: async () => ({
        messages: [
          { role: "user", content: "hi" },
          { role: "assistant", content: [{ type: "thinking", thinking: "", signature: "s" }] },
          { role: "user", content: "again" },
        ],
      }),
    });

    const sent = calls.find((c) => c.url.includes("anthropic.com")).body;
    expect(sent.messages.map((m) => m.role)).toEqual(["user", "user"]);
  });
});
