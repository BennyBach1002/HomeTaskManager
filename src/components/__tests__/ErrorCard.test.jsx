import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ErrorCard } from "../ErrorCard";

describe("ErrorCard", () => {
  it("shows the title and message", () => {
    render(<ErrorCard title="Could not load" message="Firestore is down" />);
    expect(screen.getByRole("heading")).toHaveTextContent("Could not load");
    expect(screen.getByRole("alert")).toHaveTextContent("Firestore is down");
  });

  it("calls onRetry from the button", async () => {
    const onRetry = vi.fn();
    render(<ErrorCard title="t" message="m" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
