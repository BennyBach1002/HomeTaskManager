import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "../ConfirmDialog";

describe("ConfirmDialog", () => {
  it("shows the title and message in a dialog", () => {
    render(
      <ConfirmDialog
        title="Delete Task"
        message="Really?"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveAccessibleName("Delete Task");
    expect(screen.getByText("Really?")).toBeInTheDocument();
  });

  it("calls onConfirm from the confirm button", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="t"
        message="m"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("calls onCancel from Cancel and from Escape", async () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="t"
        message="m"
        onConfirm={() => {}}
        onCancel={onCancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("is narrow by default and takes a width from className", () => {
    const { rerender } = render(
      <ConfirmDialog
        title="t"
        message="m"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveClass("max-w-md");

    rerender(
      <ConfirmDialog
        title="t"
        message="m"
        className="max-w-lg"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("dialog")).toHaveClass("max-w-lg");
    expect(screen.getByRole("dialog")).not.toHaveClass("max-w-md");
  });

  it("uses a custom confirm label and renders children", () => {
    render(
      <ConfirmDialog
        title="t"
        message="m"
        confirmLabel="Remove"
        onConfirm={() => {}}
        onCancel={() => {}}
      >
        <label>
          <input type="checkbox" /> Also delete
        </label>
      </ConfirmDialog>,
    );
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
  });
});
