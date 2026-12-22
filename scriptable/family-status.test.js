// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./family-status.js", import.meta.url), "utf8");
const AsyncFunction = (async () => {}).constructor;

const user = (id, fields) => ({
  document: {
    name: `projects/p/databases/(default)/documents/users/${id}`,
    fields,
  },
});

// Runs the widget script with stand-ins for Scriptable; returns the lines drawn.
async function run({ keychain, respond }) {
  const lines = [];
  const stacks = [];
  const noop = () => {};
  const stack = () => {
    const made = {
      addText(value) {
        lines.push(value);
        return {};
      },
      addStack: () => {
        const child = stack();
        stacks.push(child);
        return child;
      },
      addSpacer: noop,
      setPadding: noop,
      layoutHorizontally: noop,
      layoutVertically: noop,
      centerAlignContent: noop,
    };
    return made;
  };
  const globals = {
    Keychain: {
      contains: (key) => keychain.has(key),
      get: (key) => keychain.get(key),
      set: (key, value) => keychain.set(key, value),
      remove: (key) => keychain.delete(key),
    },
    Request: class {
      constructor(url) {
        this.url = url;
      }
      async loadImage() {
        return `image:${this.url}`;
      }
      async loadJSON() {
        const [statusCode, data] = respond(this.url);
        this.response = { statusCode };
        return data;
      }
    },
    ListWidget: class {
      constructor() {
        return stack();
      }
    },
    Color: class {
      static dynamic(light) {
        return light;
      }
    },
    Size: class {},
    Font: { systemFont: noop, semiboldSystemFont: noop },
    DateFormatter: class {
      useShortTimeStyle() {}
      useShortDateStyle() {}
      string() {
        return "09:00";
      }
    },
    Device: { language: () => "en" },
    config: { runsInWidget: true, widgetFamily: "medium" },
    args: {},
    Alert: null,
    Script: { setWidget: noop, complete: noop },
    console: { error: noop },
  };
  await new AsyncFunction(...Object.keys(globals), source)(...Object.values(globals));
  const rings = stacks.filter((made) => made.borderWidth).length;
  const photos = stacks.map((made) => made.backgroundImage).filter(Boolean);
  return { lines, rings, photos };
}

const signedIn = () =>
  new Map([["hometasker.widget", JSON.stringify({ apiKey: "k", projectId: "p", refreshToken: "r" })]]);

const respond = (url) => {
  if (url.includes("securetoken")) return [200, { id_token: "t", user_id: "me" }];
  if (url.endsWith("/users/me")) return [200, { fields: { householdId: { stringValue: "h" } } }];
  return [
    200,
    [
      user("b", { email: { stringValue: "an@example.com" } }),
      user("me", {
        displayName: { stringValue: "Zed" },
        profilePicture: { stringValue: "https://example.com/zed.jpg" },
        status: {
          mapValue: {
            fields: {
              key: { stringValue: "home" },
              updatedAt: { timestampValue: "2026-12-21T02:00:00.123456789Z" },
            },
          },
        },
      }),
    ],
  ];
};

describe("family status widget", () => {
  it("draws avatars only, with a ring for who is home", async () => {
    const drawn = await run({ keychain: signedIn(), respond });
    expect(drawn).toEqual({
      lines: ["A"],
      rings: 1,
      photos: ["image:https://example.com/zed.jpg"],
    });
  });

  it("shows the last result when the server is down", async () => {
    const keychain = signedIn();
    await run({ keychain, respond });
    const { lines, rings } = await run({ keychain, respond: () => [503, {}] });
    expect(rings).toBe(1);
    expect(lines).toEqual(["A", "Offline, last seen 09:00"]);
  });

  it("hides cached data when access is refused", async () => {
    const keychain = signedIn();
    await run({ keychain, respond });
    const drawn = await run({ keychain, respond: () => [403, {}] });
    expect(drawn).toEqual({
      lines: ["Open the script in Scriptable to sign in"],
      rings: 0,
      photos: [],
    });
  });

  it("asks to sign in before setup", async () => {
    const { lines } = await run({ keychain: new Map(), respond });
    expect(lines.at(-1)).toBe("Open the script in Scriptable to sign in");
  });
});
