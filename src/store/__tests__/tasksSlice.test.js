import { describe, expect, it } from "vitest";
import {
  selectAvailableTasks,
  selectMyAssignedTasks,
  selectMyCompletedTasks,
  selectMyOpenTasks,
} from "../tasksSlice";

const task = (id, status, assignedTo = null) => ({ id, status, assignedTo });

const stateWith = (items, uid = "me") => ({
  tasks: { items },
  auth: { user: uid ? { uid } : null },
});

const items = [
  task("a", "pending", "me"),
  task("b", "completed", "me"),
  task("c", "pending"),
  task("d", "pending", "other"),
  task("e", "completed", "other"),
  task("f", "taken", "me"),
];

const ids = (list) => list.map((item) => item.id);

describe("task selectors", () => {
  it("selectMyAssignedTasks returns tasks assigned to the user, any status", () => {
    expect(ids(selectMyAssignedTasks(stateWith(items)))).toEqual(["a", "b", "f"]);
  });

  it("selectMyOpenTasks leaves out completed tasks", () => {
    expect(ids(selectMyOpenTasks(stateWith(items)))).toEqual(["a", "f"]);
  });

  it("selectMyCompletedTasks returns only completed tasks of the user", () => {
    expect(ids(selectMyCompletedTasks(stateWith(items)))).toEqual(["b"]);
  });

  it("selectAvailableTasks returns pending tasks nobody has taken", () => {
    expect(ids(selectAvailableTasks(stateWith(items)))).toEqual(["c"]);
  });

  it("returns nothing for the user's lists when nobody is signed in", () => {
    const state = stateWith(items, null);
    expect(selectMyAssignedTasks(state)).toEqual([]);
    expect(selectMyOpenTasks(state)).toEqual([]);
    expect(selectMyCompletedTasks(state)).toEqual([]);
    expect(ids(selectAvailableTasks(state))).toEqual(["c"]);
  });

  it("returns the same array while the tasks have not changed", () => {
    const state = stateWith(items);
    expect(selectMyOpenTasks(state)).toBe(selectMyOpenTasks(state));
    expect(selectAvailableTasks(state)).toBe(selectAvailableTasks(state));
  });
});
