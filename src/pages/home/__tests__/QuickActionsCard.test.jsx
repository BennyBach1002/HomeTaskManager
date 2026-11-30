import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase.
vi.mock("../../../services/firebase", () => ({ updateMyStatus: vi.fn() }));

import { updateMyStatus } from "../../../services/firebase";
import { QuickActionsCard } from "../QuickActionsCard";

describe("QuickActionsCard", () => {
  beforeEach(() => {
    vi.mocked(updateMyStatus).mockReset().mockResolvedValue();
  });

  it.each([
    ["I'm home", "home"],
    ["Heading out", "away"],
    ["Going to sleep", "sleeping"],
  ])("%s sets the %s status with no note", async (name, key) => {
    const user = userEvent.setup();
    render(<QuickActionsCard />);

    await user.click(screen.getByRole("button", { name }));

    expect(updateMyStatus).toHaveBeenCalledExactlyOnceWith({ key });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reports a rejected save, and clears the report on the next try", async () => {
    vi.mocked(updateMyStatus).mockRejectedValueOnce(
      new Error("permission-denied"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    render(<QuickActionsCard />);

    await user.click(screen.getByRole("button", { name: "I'm home" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Could not save your status",
      ),
    );

    await user.click(screen.getByRole("button", { name: "I'm home" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
