import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Alert } from "../Alert";

describe("Alert", () => {
  it("renders nothing without content", () => {
    const { container } = render(<Alert type="error" message="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["error", "alert", "alert-error"],
    ["warning", "alert", "alert-warning"],
    ["success", "status", "alert-success"],
    ["info", "status", "alert-info"],
  ])("%s uses role %s and class %s", (type, role, className) => {
    render(<Alert type={type} message="hello" />);
    const el = screen.getByRole(role);
    expect(el).toHaveTextContent("hello");
    expect(el).toHaveClass(className);
  });

  it("falls back to info for an unknown type", () => {
    render(<Alert type="nope" message="x" />);
    expect(screen.getByRole("status")).toHaveClass("alert-info");
  });

  it("merges className and renders children and action", () => {
    render(
      <Alert type="error" className="mt-3" action={<button>Retry</button>}>
        <b>bold</b>
      </Alert>,
    );
    expect(screen.getByRole("alert")).toHaveClass("mt-3");
    expect(screen.getByText("bold")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
