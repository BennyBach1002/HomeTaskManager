import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase/index.js", () => ({
  completeTask: vi.fn(),
  deleteTask: vi.fn(),
  updateTask: vi.fn(),
}));
// AppLayout brings the notification bell and its own store needs.
vi.mock("../../../components/AppLayout.jsx", () => ({
  AppLayout: ({ children }) => children,
}));

import { updateTask } from "../../../services/firebase/index.js";
import { TaskDetailPage } from "../TaskDetailPage";

const members = {
  admin1: { id: "admin1", displayName: "Dad" },
  kid1: { id: "kid1", displayName: "Nicky" },
};

const renderPage = (role) => {
  const store = configureStore({
    reducer: {
      auth: () => ({ user: { uid: "admin1", role } }),
      tasks: () => ({
        items: [{ id: "t1", title: "Wash dishes", status: "pending", assignedTo: null }],
        loading: false,
        error: null,
      }),
      expenses: () => ({ items: [] }),
      members: () => ({ byId: members }),
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/tasks/t1"]}>
        <Routes>
          <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

const picker = () => screen.queryByRole("combobox", { name: "Assigned to" });

describe("assigning from the task page", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lets an admin give the task to a member", async () => {
    renderPage("admin");
    await userEvent.selectOptions(picker(), "Nicky");
    expect(updateTask).toHaveBeenCalledWith("t1", { assignedTo: "kid1" });
  });

  it("shows a member no picker", () => {
    renderPage("member");
    expect(picker()).not.toBeInTheDocument();
    expect(screen.getAllByText("Unassigned").length).toBeGreaterThan(0);
  });
});
