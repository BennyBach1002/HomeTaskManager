import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase. The test plays the households/{id} listener.
const household = vi.hoisted(() => ({ onChange: null, onError: null }));
vi.mock("../../../services/firebase/households.js", () => ({
  observeHousehold: vi.fn((id, onChange, onError) => {
    household.onChange = onChange;
    household.onError = onError;
    return () => {};
  }),
}));
vi.mock("../../../services/firebase", () => ({ markNotificationRead: vi.fn() }));
vi.mock("../../../services/firebase/aiLogs.js", () => ({
  observeAiLogs: vi.fn(() => () => {}),
}));
vi.mock("../../../components/BottomNav", () => ({ BottomNav: () => null }));

import { observeHousehold } from "../../../services/firebase/households.js";
import { aqaraReducer } from "../../../store/aqaraSlice";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { expensesReducer, setExpenses } from "../../../store/expensesSlice";
import { membersReducer } from "../../../store/membersSlice";
import { metersReducer } from "../../../store/metersSlice";
import { notificationsReducer } from "../../../store/notificationsSlice";
import { setTasks, tasksReducer } from "../../../store/tasksSlice";
import { HomePage } from "../HomePage";

const NEUTRAL = "Your home is calm, affluent, and on track today.";

function renderHome(householdId = "home-1") {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      tasks: tasksReducer,
      expenses: expensesReducer,
      meters: metersReducer,
      aqara: aqaraReducer,
      members: membersReducer,
      notifications: notificationsReducer,
    },
  });
  store.dispatch(setAuthUser({ uid: "u1", displayName: "Sam", householdId }));
  store.dispatch(setTasks([]));
  store.dispatch(setExpenses([]));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </Provider>,
  );
}

describe("HomePage household name", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    household.onChange = null;
    household.onError = null;
  });

  it("shows the name from the household record", () => {
    renderHome();
    expect(observeHousehold).toHaveBeenCalledWith("home-1", expect.any(Function), expect.any(Function));
    act(() => household.onChange({ id: "home-1", name: "Maple House" }));
    expect(screen.getByText("Maple House is calm, affluent, and on track today.")).toBeInTheDocument();
  });

  it("shows neutral text while the record loads", () => {
    renderHome();
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument();
  });

  it("shows neutral text when the record has no name", () => {
    renderHome();
    act(() => household.onChange({ id: "home-1", name: null }));
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument();
  });

  it("shows neutral text when the record does not exist", () => {
    renderHome();
    act(() => household.onChange(null));
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument();
  });

  it("drops a loaded name when the record cannot be read", () => {
    renderHome();
    act(() => household.onChange({ id: "home-1", name: "Maple House" }));
    act(() => household.onError(new Error("permission-denied")));
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument();
    expect(screen.queryByText(/Maple House/)).not.toBeInTheDocument();
  });

  it("shows neutral text and reads nothing without a household", () => {
    renderHome(null);
    expect(observeHousehold).not.toHaveBeenCalled();
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument();
  });
});
