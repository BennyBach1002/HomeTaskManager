import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CompactTaskRow } from "../CompactTaskRow";

const renderRow = (task, props) =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<CompactTaskRow task={task} {...props} />} />
        <Route path="/tasks/:id" element={<p>detail page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const pending = { id: "t1", title: "Buy milk", status: "open" };

describe("CompactTaskRow", () => {
  it("shows the title and the status label", () => {
    renderRow(pending);
    expect(screen.getByText("Buy milk")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Pending" })).toHaveClass(
      "badge-neutral",
    );
  });

  it("uses the status colour for a completed task", () => {
    renderRow({ ...pending, status: "completed" });
    expect(screen.getByRole("img", { name: "Done" })).toHaveClass(
      "badge-success",
    );
  });

  it("opens the task on click", async () => {
    renderRow(pending);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByText("detail page")).toBeInTheDocument();
  });

  it.each(["{Enter}", " "])("opens the task on key %s", async (key) => {
    renderRow(pending);
    screen.getByRole("button").focus();
    await userEvent.keyboard(key);
    expect(screen.getByText("detail page")).toBeInTheDocument();
  });

  it("applies the outlined and dimmed styles", () => {
    renderRow(pending, { variant: "outlined", dimmed: true, chevron: false });
    const row = screen.getByRole("button");
    expect(row).toHaveClass("border", "opacity-70");
  });
});
