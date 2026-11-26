import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase/index.js", () => ({ createTask: vi.fn() }));

import { createTask } from "../../../services/firebase/index.js";
import { AddTaskDialog } from "../AddTaskDialog";

const renderDialog = (onClose = vi.fn()) => {
  const store = configureStore({
    reducer: { auth: () => ({ user: { uid: "admin1", householdId: "home-1" } }) },
  });
  render(
    <Provider store={store}>
      <AddTaskDialog onClose={onClose} />
    </Provider>,
  );
  return onClose;
};

const fillRequired = async () => {
  const [title] = screen.getAllByRole("textbox");
  await userEvent.type(title, "  Take out trash ");
  await userEvent.type(screen.getAllByRole("textbox")[1], "Bins go out Tuesday");
  await userEvent.selectOptions(screen.getByRole("combobox"), "Errands");
};

describe("AddTaskDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates the task in the admin's household and closes", async () => {
    createTask.mockResolvedValue("new-id");
    const onClose = renderDialog();

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(createTask).toHaveBeenCalledWith({
      householdId: "home-1",
      title: "Take out trash",
      description: "Bins go out Tuesday",
      category: "Errands",
      status: "pending",
      createdBy: "admin1",
      dueDate: null,
      estimatedCost: "",
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays open when saving fails", async () => {
    createTask.mockRejectedValue(new Error("offline"));
    const onClose = renderDialog();

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(createTask).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not submit without the required fields", async () => {
    renderDialog();
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));
    expect(createTask).not.toHaveBeenCalled();
  });

  it("calls onClose from Cancel", async () => {
    const onClose = renderDialog();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
