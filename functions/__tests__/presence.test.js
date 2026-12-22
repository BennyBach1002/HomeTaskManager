// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { ROUTINES } from "../../src/services/routines/routines.js";
import { EVENTS, handlePresence } from "../presence.js";

const keys = `${createHash("sha256").update("secret").digest("hex")}:u1`;

function setup(user, members = ["u1", "u2", "u3"]) {
  const transaction = {
    get: vi.fn(async (ref) =>
      ref === "users/u1" ? { data: () => user } : { docs: members.map((id) => ({ id })) },
    ),
    update: vi.fn(),
  };
  const items = [];
  const db = {
    doc: (path) => path,
    collection: (path) => ({
      where: () => "members",
      get: async () => ({ docs: [] }),
      doc: () => ({
        id: "n1",
        set: async (item) => items.push([path, item]),
        update: async () => {},
      }),
    }),
    runTransaction: (run) => run(transaction),
  };
  const send = (request) =>
    handlePresence({
      db,
      messaging: { sendEach: vi.fn() },
      keys,
      method: "POST",
      authorization: "Bearer secret",
      body: { event: "arrive" },
      ...request,
    });
  return { transaction, items, send };
}

const sam = (key) => ({
  householdId: "h1",
  displayName: "Sam",
  status: key && { key },
});

describe("handlePresence", () => {
  it("sets Home and tells every other member", async () => {
    const { transaction, items, send } = setup(sam("away"));

    expect(await send()).toEqual({
      code: 200,
      data: { applied: true, status: "home", notified: 2 },
    });
    expect(transaction.update).toHaveBeenCalledWith("users/u1", {
      status: { key: "home", note: "", updatedAt: expect.any(Date) },
    });
    expect(items.map(([path]) => path)).toEqual([
      "users/u2/notifications",
      "users/u3/notifications",
    ]);
    expect(items[0][1]).toMatchObject({
      type: "member_home",
      householdId: "h1",
      taskTitle: "Sam",
      readAt: null,
    });
  });

  it.each([
    ["arrive", undefined, true],
    ["arrive", "away", true],
    ["arrive", "home", false],
    ["arrive", "busy", false],
    ["arrive", "sleeping", false],
    ["leave", undefined, true],
    ["leave", "home", true],
    ["leave", "busy", true],
    ["leave", "sleeping", true],
    ["leave", "away", false],
  ])("%s from %s applies: %s", async (event, current, applied) => {
    const { transaction, items, send } = setup(sam(current));
    const { data } = await send({ body: { event } });

    expect(data.applied).toBe(applied);
    expect(transaction.update).toHaveBeenCalledTimes(applied ? 1 : 0);
    if (!applied) expect(items).toHaveLength(0);
  });

  it("tells the others when you leave", async () => {
    const { items, send } = setup(sam("home"));
    const { data } = await send({ body: { event: "leave" } });

    expect(data.notified).toBe(2);
    expect(items[0][1]).toMatchObject({
      type: "member_left",
      taskTitle: "Sam",
    });
  });

  it.each([
    [405, { method: "GET" }],
    [503, { keys: "" }],
    [401, { authorization: "Bearer wrong" }],
    [401, { authorization: undefined }],
    [400, { body: { event: "toString" } }],
    [400, { body: undefined }],
  ])("answers %i without touching data", async (code, request) => {
    const { transaction, send } = setup(sam("away"));

    expect((await send(request)).code).toBe(code);
    expect(transaction.get).not.toHaveBeenCalled();
  });

  it.each([undefined, { householdId: null }])("changes nothing for %s", async (user) => {
    const { transaction, send } = setup(user);

    expect((await send()).code).toBe(403);
    expect(transaction.update).not.toHaveBeenCalled();
  });

  it("ignores spaces in the secret", async () => {
    const { send } = setup(sam("away"));
    const spaced = ` ${keys.replace(":", " : ")} `;

    expect((await send({ keys: spaced })).code).toBe(200);
  });

  it("uses the same statuses as the app", () => {
    for (const [event, { status }] of Object.entries(EVENTS)) {
      expect(status).toBe(ROUTINES[event].status);
    }
  });
});
