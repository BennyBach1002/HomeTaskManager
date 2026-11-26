import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase: the barrel is replaced wholesale.
vi.mock("../../../services/firebase/index.js", () => ({
  sendVerificationEmail: vi.fn(),
  refreshEmailVerified: vi.fn(),
}));

import { refreshEmailVerified, sendVerificationEmail } from "../../../services/firebase/index.js";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { EmailVerificationPanel } from "../EmailVerificationPanel";

function renderPanel(emailVerified) {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(setAuthUser({ uid: "u1", email: "me@example.com", emailVerified }));
  render(
    <Provider store={store}>
      <EmailVerificationPanel />
    </Provider>,
  );
  return store;
}

beforeEach(() => vi.clearAllMocks());

describe("EmailVerificationPanel", () => {
  it("shows nothing to a verified user", () => {
    renderPanel(true);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sends the verification email and says where it went", async () => {
    sendVerificationEmail.mockResolvedValue();
    const user = userEvent.setup();
    renderPanel(false);

    await user.click(screen.getByRole("button", { name: "Send verification email" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "We sent a verification link to me@example.com.",
    );
    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it("shows the error when sending fails", async () => {
    sendVerificationEmail.mockRejectedValue({ code: "auth/too-many-requests" });
    const user = userEvent.setup();
    renderPanel(false);

    await user.click(screen.getByRole("button", { name: "Send verification email" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts. Wait a moment and try again.",
    );
  });

  it("says so when the email is still not verified", async () => {
    refreshEmailVerified.mockResolvedValue(false);
    const user = userEvent.setup();
    const store = renderPanel(false);

    await user.click(screen.getByRole("button", { name: "I've verified, check again" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your email is not verified yet.",
    );
    expect(store.getState().auth.user.emailVerified).toBe(false);
  });

  it("marks the user verified and goes away once the check passes", async () => {
    refreshEmailVerified.mockResolvedValue(true);
    const user = userEvent.setup();
    const store = renderPanel(false);

    await user.click(screen.getByRole("button", { name: "I've verified, check again" }));

    expect(store.getState().auth.user.emailVerified).toBe(true);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
