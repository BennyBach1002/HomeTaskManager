// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { alertAssignee } from "../taskAlert.js";

const NOW = 1_000_000;
const task = { householdId: "h1", assignedTo: "u2", title: "Dishes", assignedAt: { toMillis: () => NOW - 1000 } };

function run({ task: taskData = task, households = { u1: "h1", u2: "h1" }, callerId = "u1" } = {}) {
  const sets = [];
  const db = {
    doc: (path) => ({
      get: async () => ({ data: () => (path.startsWith("tasks/") ? taskData : { householdId: households[path.split("/")[1]] }) }),
    }),
    collection: (path) => ({
      get: async () => ({ docs: [] }),
      doc: () => ({ id: "n1", set: async (item) => sets.push([path, item]), update: async () => {} }),
    }),
  };
  const done = alertAssignee({ db, messaging: { sendEach: vi.fn() }, callerId, taskId: "t1", now: NOW });
  return { sets, done };
}

describe("alertAssignee", () => {
  it("alerts the assignee of a task given just now", async () => {
    const { sets, done } = run();
    expect(await done).toEqual({ sent: 1, failed: 0 });
    expect(sets).toEqual([
      ["users/u2/notifications", expect.objectContaining({ type: "task_assigned", taskId: "t1", taskTitle: "Dishes", householdId: "h1" })],
    ]);
  });

  it.each([
    ["unassigned", { ...task, assignedTo: null }],
    ["assigned to the caller", { ...task, assignedTo: "u1" }],
    ["assigned long ago", { ...task, assignedAt: { toMillis: () => NOW - 3 * 60 * 1000 } }],
    ["never assigned at", { ...task, assignedAt: null }],
    ["missing", null],
  ])("sends nothing for a task that is %s", async (_, taskData) => {
    const { sets, done } = run({ task: taskData });
    expect(await done).toEqual({ sent: 0, failed: 0 });
    expect(sets).toHaveLength(0);
  });

  it.each([
    ["caller", { u1: "h2", u2: "h1" }],
    ["assignee", { u1: "h1", u2: "h2" }],
  ])("refuses when the %s is in another household", async (_, households) => {
    const { sets, done } = run({ households });
    await expect(done).rejects.toThrow("not-in-household");
    expect(sets).toHaveLength(0);
  });
});
