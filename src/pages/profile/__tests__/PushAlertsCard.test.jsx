import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => ({
  getPushState: vi.fn(),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
}));
vi.mock("../../../services/firebase/index.js", () => push);

import { PushAlertsCard } from "../PushAlertsCard.jsx";

function renderCard() {
  const store = configureStore({
    reducer: { auth: () => ({ user: { uid: "u1" } }) },
  });
  render(
    <Provider store={store}>
      <PushAlertsCard />
    </Provider>,
  );
  return screen.getByRole("switch", { name: "Alerts on this phone" });
}

describe("PushAlertsCard", () => {
  beforeEach(() => vi.resetAllMocks());

  it("turns alerts on and off", async () => {
    push.getPushState.mockReturnValue("off");
    push.enablePush.mockResolvedValue("on");
    const toggle = renderCard();

    await userEvent.click(toggle);
    expect(push.enablePush).toHaveBeenCalledWith("u1", expect.any(String));
    expect(toggle).toBeChecked();

    await userEvent.click(toggle);
    expect(push.disablePush).toHaveBeenCalledWith("u1");
    expect(toggle).not.toBeChecked();
  });

  it.each([
    ["needsInstall", /add the app to your Home Screen/],
    ["unsupported", /cannot receive alerts/],
    ["notConfigured", /not set up yet/],
    ["blocked", /Alerts are blocked/],
  ])("disables the switch and explains %s", (state, hint) => {
    push.getPushState.mockReturnValue(state);
    expect(renderCard()).toBeDisabled();
    expect(screen.getByText(hint)).toBeInTheDocument();
  });

  it("shows an error and lets the member retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    push.getPushState.mockReturnValue("off");
    push.enablePush.mockRejectedValue(new Error("offline"));
    const toggle = renderCard();

    await userEvent.click(toggle);

    expect(screen.getByRole("alert")).toHaveTextContent("Could not change alerts");
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();
  });
});
