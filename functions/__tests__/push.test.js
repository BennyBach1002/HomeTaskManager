// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../src/locales/en/translation.json";
import viLocale from "../../src/locales/vi/translation.json";
import zhCN from "../../src/locales/zh-CN/translation.json";
import { ping, sendPending, sendPush, TITLES } from "../push.js";

const device = (token, locale) => ({
  data: () => ({ token, locale }),
  ref: { delete: vi.fn(async () => {}) },
});

function setup(devices, errors = []) {
  const get = vi.fn(async () => ({ docs: devices }));
  const db = { collection: vi.fn(() => ({ get })) };
  const messaging = {
    sendEach: vi.fn(async (messages) => ({
      responses: messages.map((_, index) => ({ error: errors[index] })),
    })),
  };
  const send = (notification) =>
    sendPush({ db, messaging, userId: "u1", notificationId: "n1", notification });
  return { db, messaging, send };
}

const assigned = { type: "task_assigned", taskId: "t1", taskTitle: "Wash dishes" };

afterEach(() => vi.restoreAllMocks());

describe("sendPush", () => {
  it("sends each device the title in its own language", async () => {
    const { db, messaging, send } = setup([device("a", "vi"), device("b", "fr")]);
    await send(assigned);

    expect(db.collection).toHaveBeenCalledWith("users/u1/pushTokens");
    const [first, second] = messaging.sendEach.mock.calls[0][0];
    expect(first).toEqual({
      token: "a",
      webpush: {
        notification: { title: TITLES.task_assigned.vi, body: "Wash dishes" },
        data: { taskId: "t1", notificationId: "n1" },
      },
    });
    expect(second.webpush.notification.title).toBe("Task assigned to you");
  });

  it.each(["task_taken", "something_else", undefined])("sends nothing for %s", async (type) => {
    const { messaging, send } = setup([device("a", "en")]);
    await send({ ...assigned, type });
    expect(messaging.sendEach).not.toHaveBeenCalled();
  });

  it("sends nothing to a user with no device", async () => {
    const { messaging, send } = setup([]);
    await send(assigned);
    expect(messaging.sendEach).not.toHaveBeenCalled();
  });

  it("deletes dead tokens and keeps the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const devices = [device("ok", "en"), device("gone", "en"), device("busy", "en")];
    const { send } = setup(devices, [
      undefined,
      { code: "messaging/registration-token-not-registered" },
      { code: "messaging/internal-error" },
    ]);
    await send(assigned);

    expect(devices.map(({ ref }) => ref.delete.mock.calls.length)).toEqual([0, 1, 0]);
  });
});

describe("sendPending", () => {
  const item = (id, data) => ({
    id,
    data: () => ({ ...assigned, ...data }),
    ref: { parent: { parent: { id: "u1" } }, update: vi.fn(async () => {}) },
  });

  function run(items, sendEach) {
    const where = vi.fn(() => ({ get: async () => ({ docs: items }) }));
    const db = {
      collectionGroup: vi.fn(() => ({ where })),
      collection: () => ({ get: async () => ({ docs: [device("a", "en")] }) }),
    };
    const messaging = {
      sendEach: vi.fn(sendEach ?? (async () => ({ responses: [{}] }))),
    };
    return { db, where, messaging, done: sendPending({ db, messaging, now: 600_000 }) };
  }

  it("sends each new item once and marks it", async () => {
    const fresh = item("n1");
    const sent = item("n2", { pushed: true });
    const { db, where, messaging, done } = run([fresh, sent]);
    await done;

    expect(db.collectionGroup).toHaveBeenCalledWith("notifications");
    expect(where).toHaveBeenCalledWith("createdAt", ">", new Date(0));
    expect(messaging.sendEach).toHaveBeenCalledTimes(1);
    expect(fresh.ref.update).toHaveBeenCalledWith({ pushed: true });
    expect(sent.ref.update).not.toHaveBeenCalled();
  });

  it("leaves a failed item for the next run and still sends the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = item("n1");
    const working = item("n2");
    const { done } = run([failing, working], async ([message]) => {
      if (message.webpush.data.notificationId === "n1") throw new Error("offline");
      return { responses: [{}] };
    });
    await done;

    expect(failing.ref.update).not.toHaveBeenCalled();
    expect(working.ref.update).toHaveBeenCalledWith({ pushed: true });
  });
});

describe("ping", () => {
  const refs = {};
  function run(sendEach) {
    const db = {
      collection: (path) => ({
        get: async () => ({ docs: [device("a", "en")] }),
        doc: () => {
          const userId = path.split("/")[1];
          refs[userId] = { id: `n-${userId}`, set: vi.fn(async () => {}), update: vi.fn(async () => {}) };
          return refs[userId];
        },
      }),
    };
    const messaging = { sendEach: vi.fn(sendEach ?? (async () => ({ responses: [{}] }))) };
    const done = ping({
      db,
      messaging,
      userIds: ["u1", "u2"],
      notification: { type: "task_assigned", taskTitle: "Hi" },
      now: new Date(0),
    });
    return { messaging, done };
  }

  it("saves the item, sends now and marks it pushed for each user", async () => {
    const { messaging, done } = run();
    expect(await done).toEqual({ sent: 2, failed: 0 });

    expect(refs.u1.set).toHaveBeenCalledWith({
      type: "task_assigned",
      taskTitle: "Hi",
      createdAt: new Date(0),
      readAt: null,
    });
    expect(messaging.sendEach).toHaveBeenCalledTimes(2);
    expect(refs.u1.update).toHaveBeenCalledWith({ pushed: true });
  });

  it("leaves a failed send unmarked and still pings the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { done } = run(async ([message]) => {
      if (message.webpush.data.notificationId === "n-u1") throw new Error("offline");
      return { responses: [{}] };
    });
    expect(await done).toEqual({ sent: 1, failed: 1 });

    expect(refs.u1.set).toHaveBeenCalled();
    expect(refs.u1.update).not.toHaveBeenCalled();
    expect(refs.u2.update).toHaveBeenCalledWith({ pushed: true });
  });
});

it("uses the same titles as the app", () => {
  const locales = { en, vi: viLocale, "zh-CN": zhCN };
  for (const titles of Object.values(TITLES)) {
    for (const [locale, title] of Object.entries(titles)) {
      expect(title).toBe(locales[locale][titles.en] ?? titles.en);
    }
  }
});
