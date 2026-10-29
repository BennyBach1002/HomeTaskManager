import { describe, expect, it } from "vitest";
import { store } from "../store";

describe("root store", () => {
  it("registers every existing slice", () => {
    expect(Object.keys(store.getState()).sort()).toEqual([
      "aiLogs",
      "auth",
      "chat",
      "documents",
      "expenses",
      "members",
      "meters",
      "notifications",
      "smartHome",
      "tasks",
      "theme",
    ]);
  });
});
