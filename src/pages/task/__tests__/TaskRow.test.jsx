import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { TaskRow } from "../TaskRow";

const renderRow = (task, { uid = "me", ...props } = {}) => {
  const store = configureStore({
    reducer: { auth: () => ({ user: uid ? { uid } : null }) },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<TaskRow task={task} {...props} />} />
          <Route path="/tasks/:id" element={<p>detail page</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

const open = { id: "t1", title: "Buy milk", status: "pending", description: "2 litres" };

describe("TaskRow", () => {
  it("shows the title, description and a checkbox for an open task", () => {
    renderRow(open);
    expect(screen.getByText("Buy milk")).toBeInTheDocument();
    expect(screen.getByText("2 litres")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("hides the description when showSummary is false", () => {
    renderRow(open, { showSummary: false });
    expect(screen.queryByText("2 litres")).not.toBeInTheDocument();
  });

  it("calls onToggleAssign with the task when the checkbox is clicked", async () => {
    const onToggleAssign = vi.fn();
    renderRow(open, { onToggleAssign });
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onToggleAssign).toHaveBeenCalledWith(open);
  });

  it("checks the box for a task assigned to the signed-in user", () => {
    renderRow({ ...open, assignedTo: "me" });
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("shows a lock instead of a checkbox for a completed task", () => {
    renderRow({ ...open, status: "completed", assignedTo: "me" });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Completed, can't be changed" }),
    ).toBeInTheDocument();
  });

  it("shows a lock when someone else took the task", () => {
    renderRow(
      { ...open, assignedTo: "other" },
      { assignee: { displayName: "Sam" } },
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    // The status badge and the lock both name the member.
    expect(screen.getAllByRole("img", { name: "Taken by Sam" })).toHaveLength(2);
  });

  it("opens the task when the row is clicked", async () => {
    renderRow(open);
    await userEvent.click(screen.getByText("Buy milk"));
    expect(screen.getByText("detail page")).toBeInTheDocument();
  });
});
