import { describe, expect, it } from "vitest";
import tasksReducer, {
  addTask,
  clearTasks,
  removeTask,
  setTasks,
  setTasksError,
  setTasksLoading,
  toggleTaskStatus,
} from "../tasksSlice";
import {
  expensesReducer,
  clearExpenses,
  setExpenses,
  setExpensesError,
  setExpensesLoading,
} from "../expensesSlice";
import {
  metersReducer,
  clearMeterReadings,
  setMeterReadings,
  setMeterReadingsError,
  setMeterReadingsLoading,
} from "../metersSlice";
import notificationsReducer, {
  clearNotifications,
  setNotifications,
  setNotificationsError,
  setNotificationsLoading,
} from "../notificationsSlice";

const items = [{ id: "a" }, { id: "b" }];

// tasks, expenses, meters and notifications share the same items/loading/error shape.
// The last value is what `loading` is after clear (notifications stop loading).
const cases = [
  [
    "tasks",
    tasksReducer,
    { set: setTasks, loading: setTasksLoading, error: setTasksError, clear: clearTasks },
    true,
  ],
  [
    "expenses",
    expensesReducer,
    { set: setExpenses, loading: setExpensesLoading, error: setExpensesError, clear: clearExpenses },
    true,
  ],
  [
    "meters",
    metersReducer,
    {
      set: setMeterReadings,
      loading: setMeterReadingsLoading,
      error: setMeterReadingsError,
      clear: clearMeterReadings,
    },
    true,
  ],
  [
    "notifications",
    notificationsReducer,
    {
      set: setNotifications,
      loading: setNotificationsLoading,
      error: setNotificationsError,
      clear: clearNotifications,
    },
    false,
  ],
];

describe.each(cases)("%s slice", (_name, reducer, a, loadingAfterClear) => {
  const initial = reducer(undefined, { type: "@@init" });

  it("starts empty and loading", () => {
    expect(initial).toEqual({ items: [], loading: true, error: null });
  });

  it("stores items and stops loading", () => {
    expect(reducer(initial, a.set(items))).toEqual({ items, loading: false, error: null });
  });

  it("clears a previous error when items arrive", () => {
    const failed = reducer(initial, a.error("boom"));
    expect(reducer(failed, a.set(items)).error).toBeNull();
  });

  it("records an error and stops loading", () => {
    const state = reducer(initial, a.error("boom"));
    expect(state.error).toBe("boom");
    expect(state.loading).toBe(false);
  });

  it("goes back to loading and clears the error", () => {
    const failed = reducer(initial, a.error("boom"));
    const state = reducer(failed, a.loading());
    expect(state.loading).toBe(true);
    expect(state.error).toBeNull();
  });

  it("clear empties the list", () => {
    const state = reducer(reducer(initial, a.set(items)), a.clear());
    expect(state.items).toEqual([]);
    expect(state.error).toBeNull();
    expect(state.loading).toBe(loadingAfterClear);
  });
});

describe("tasks slice – task actions", () => {
  const base = tasksReducer(
    undefined,
    setTasks([
      { id: "1", status: "pending", checked: false },
      { id: "2", status: "completed", checked: true },
    ]),
  );

  it("toggles pending to completed and checks it", () => {
    const task = tasksReducer(base, toggleTaskStatus("1")).items[0];
    expect(task).toMatchObject({ status: "completed", checked: true });
  });

  it("toggles completed back to pending", () => {
    const task = tasksReducer(base, toggleTaskStatus("2")).items[1];
    expect(task).toMatchObject({ status: "pending", checked: false });
  });

  it("ignores an unknown task id", () => {
    expect(tasksReducer(base, toggleTaskStatus("nope"))).toEqual(base);
  });

  it("adds new tasks to the front", () => {
    const state = tasksReducer(base, addTask({ id: "3" }));
    expect(state.items.map((t) => t.id)).toEqual(["3", "1", "2"]);
  });

  it("removes a task by id", () => {
    const state = tasksReducer(base, removeTask("1"));
    expect(state.items.map((t) => t.id)).toEqual(["2"]);
  });
});
