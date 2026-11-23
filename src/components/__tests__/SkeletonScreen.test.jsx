import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SkeletonScreen } from "../SkeletonScreen";

describe("SkeletonScreen", () => {
  it("renders an accessible busy status region", () => {
    render(<SkeletonScreen />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveAttribute("aria-label");
  });

  it("renders skeleton placeholders", () => {
    const { container } = render(<SkeletonScreen />);
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);
  });
});
