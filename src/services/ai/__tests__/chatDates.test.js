import { describe, expect, it } from "vitest";
import { buildChatContext } from "../chatContext";
import { runReadTool } from "../queryTools";

// Local midnight, as the app stores a day. Its UTC date is the day before east of UTC.
const localDay = (month, day) => new Date(2026, month - 1, day).toISOString();
const slice = (items) => ({ items, loading: false, error: null });
const state = {
  auth: { user: { uid: "u1" } },
  members: { byId: {} },
  tasks: slice([
    { id: "t1", title: "Pay rent", dueDate: localDay(11, 27), completedAt: null },
  ]),
  expenses: slice([{ id: "e1", amount: 5, paidAt: localDay(12, 1) }]),
  documents: slice([{ id: "d1", title: "Net", dueDate: "2026-12-05", lastPaidAt: localDay(11, 5) }]),
  meters: slice([]),
  aqara: { switches: [] },
};
const search = (tool) => JSON.parse(runReadTool(tool, {}, state).content).items[0];

describe("dates given to the assistant", () => {
  it("are the local calendar day in the snapshot", () => {
    const context = buildChatContext(state);

    expect(context.tasks[0].dueDate).toBe("2026-11-27");
    expect(context.tasks[0]).not.toHaveProperty("completedAt");
    expect(context.recentExpenses[0].paidAt).toBe("2026-12-01");
    expect(context.documents[0].dueDate).toBe("2026-12-05");
  });

  it("are the local calendar day in search results", () => {
    expect(search("search_tasks").dueDate).toBe("2026-11-27");
    expect(search("search_expenses").paidAt).toBe("2026-12-01");
    expect(search("search_documents").lastPaidAt).toBe("2026-11-05");
  });
});
