import { afterEach, describe, expect, it, vi } from "vitest";
import { i18n } from "../../../i18n.js";
import {
  MAX_SENT_CHARS,
  MAX_SENT_MESSAGES,
  sendMessage,
  trimHistory,
} from "../chatService";

vi.mock("../../firebase/client", () => ({ auth: {} }));

// One confirmed command: request, tool call, tool result, reply.
const command = (n, text = "light on") => [
  { role: "user", content: `${text} ${n}` },
  { role: "assistant", content: [{ type: "tool_use", id: `t${n}` }] },
  { role: "user", content: [{ type: "tool_result", tool_use_id: `t${n}` }] },
  { role: "assistant", content: "done" },
];
const history = (count) => Array.from({ length: count }, (_, i) => command(i + 1)).flat();

describe("trimHistory", () => {
  it("keeps a short chat whole", () => {
    expect(trimHistory(history(3))).toHaveLength(12);
  });

  it("drops whole old turns once the chat passes the server limit", () => {
    const sent = trimHistory([...history(10), { role: "user", content: "again" }]);
    expect(sent.length).toBeLessThanOrEqual(MAX_SENT_MESSAGES);
    expect(sent[0]).toEqual({ role: "user", content: "light on 2" });
    expect(sent.at(-1).content).toBe("again");
  });

  it("also drops old turns when they are too large", () => {
    const big = "x".repeat(MAX_SENT_CHARS / 2);
    const sent = trimHistory([...command(1, big), ...command(2, big), ...command(3)]);
    expect(sent[0].content).toContain(" 2");
  });

  it("never cuts inside the latest turn", () => {
    const huge = command(1, "x".repeat(MAX_SENT_CHARS));
    expect(trimHistory(huge)).toEqual(huge);
  });
});

describe("a cut-off reply", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    await i18n.changeLanguage("en");
  });

  it("is reported in the user's language", async () => {
    await i18n.changeLanguage("vi");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 502,
        json: async () => ({ code: "reply-truncated", error: "The reply was cut off." }),
      })),
    );
    await expect(sendMessage([{ role: "user", content: "hi" }], {})).rejects.toThrow(
      "bị cắt ngang",
    );
  });
});

describe("sendMessage date", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the browser's local date", async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ text: "ok" }) }));
    vi.stubGlobal("fetch", fetch);

    await sendMessage([{ role: "user", content: "hi" }], {});

    const now = new Date();
    const pad = (number) => String(number).padStart(2, "0");
    expect(JSON.parse(fetch.mock.calls[0][1].body).today).toBe(
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    );
  });
});
