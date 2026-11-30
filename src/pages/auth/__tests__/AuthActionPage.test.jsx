import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase: the barrel is replaced wholesale.
vi.mock("../../../services/firebase", () => ({
  verifyResetCode: vi.fn(),
  confirmNewPassword: vi.fn(),
  applyEmailActionCode: vi.fn(),
  refreshEmailVerified: vi.fn(),
  signOutUser: vi.fn(),
}));

import {
  applyEmailActionCode,
  confirmNewPassword,
  refreshEmailVerified,
  signOutUser,
  verifyResetCode,
} from "../../../services/firebase";
import { authReducer, setAuthUser } from "../../../store/authSlice";
import { themeReducer } from "../../../store/themeSlice";
import { AuthActionPage } from "../AuthActionPage";

function openLink(query, signedInUser = null) {
  const store = configureStore({ reducer: { auth: authReducer, theme: themeReducer } });
  store.dispatch(setAuthUser(signedInUser));
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/auth/action${query}`]}>
        <Routes>
          <Route path="/auth/action" element={<AuthActionPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

async function choosePassword(user, password, confirmation = password) {
  await user.type(await screen.findByLabelText("New password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirmation);
  await user.click(screen.getByRole("button", { name: "Save new password" }));
}

beforeEach(() => vi.clearAllMocks());

describe("AuthActionPage password reset", () => {
  it("saves the new password and signs out the same account", async () => {
    verifyResetCode.mockResolvedValue("me@example.com");
    confirmNewPassword.mockResolvedValue();
    signOutUser.mockResolvedValue();
    const user = userEvent.setup();
    openLink("?mode=resetPassword&oobCode=code-1", { uid: "u1", email: "Me@example.com" });

    expect(await screen.findByText("Choose a new password for me@example.com.")).toBeInTheDocument();
    await choosePassword(user, "brand-new-1");

    expect(
      await screen.findByText("Your password has been changed. Log in with your new password."),
    ).toBeInTheDocument();
    expect(confirmNewPassword).toHaveBeenCalledWith("code-1", "brand-new-1");
    expect(signOutUser).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("keeps another signed-in account signed in", async () => {
    verifyResetCode.mockResolvedValue("me@example.com");
    confirmNewPassword.mockResolvedValue();
    const user = userEvent.setup();
    openLink("?mode=resetPassword&oobCode=code-1", { uid: "u2", email: "other@example.com" });

    await choosePassword(user, "brand-new-1");

    expect(
      await screen.findByText("Your password has been changed. Log in with your new password."),
    ).toBeInTheDocument();
    expect(signOutUser).not.toHaveBeenCalled();
  });

  it("blocks passwords that do not match", async () => {
    verifyResetCode.mockResolvedValue("me@example.com");
    const user = userEvent.setup();
    openLink("?mode=resetPassword&oobCode=code-1");

    await choosePassword(user, "brand-new-1", "brand-new-2");

    expect(await screen.findByRole("alert")).toHaveTextContent("The passwords do not match.");
    expect(confirmNewPassword).not.toHaveBeenCalled();
  });

  it("keeps the form when Firebase rejects a weak password", async () => {
    verifyResetCode.mockResolvedValue("me@example.com");
    confirmNewPassword.mockRejectedValue({ code: "auth/weak-password" });
    const user = userEvent.setup();
    openLink("?mode=resetPassword&oobCode=code-1");

    await choosePassword(user, "123456");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a password with at least 6 characters.",
    );
    expect(screen.getByLabelText("New password")).toHaveValue("123456");
    expect(screen.getByRole("button", { name: "Save new password" })).toBeEnabled();
  });

  it("sends an expired link to request a new one", async () => {
    verifyResetCode.mockRejectedValue({ code: "auth/expired-action-code" });
    openLink("?mode=resetPassword&oobCode=old");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This link has expired. Request a new one.",
    );
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/reset-password",
    );
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });

  it("offers a retry when Firebase cannot be reached", async () => {
    verifyResetCode
      .mockRejectedValueOnce({ code: "auth/network-request-failed" })
      .mockResolvedValueOnce("me@example.com");
    const user = userEvent.setup();
    openLink("?mode=resetPassword&oobCode=code-1");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach Firebase. Check your internet connection.",
    );
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByLabelText("New password")).toBeInTheDocument();
  });
});

describe("AuthActionPage email links", () => {
  it("verifies the email only when the button is clicked", async () => {
    applyEmailActionCode.mockResolvedValue();
    refreshEmailVerified.mockResolvedValue(true);
    const user = userEvent.setup();
    const store = openLink("?mode=verifyEmail&oobCode=verify-1", { uid: "u1", email: "me@example.com" });

    const button = await screen.findByRole("button", { name: "Verify email" });
    // Mail scanners open links; opening the page must not use the code.
    await act(async () => {});
    expect(applyEmailActionCode).not.toHaveBeenCalled();

    await user.click(button);

    expect(await screen.findByText("Your email address is verified.")).toBeInTheDocument();
    expect(applyEmailActionCode).toHaveBeenCalledWith("verify-1");
    await waitFor(() => expect(store.getState().auth.user.emailVerified).toBe(true));
  });

  it("points a recovered email to a password reset", async () => {
    applyEmailActionCode.mockResolvedValue();
    const user = userEvent.setup();
    openLink("?mode=recoverEmail&oobCode=recover-1");

    await user.click(await screen.findByRole("button", { name: "Restore email" }));

    expect(await screen.findByRole("link", { name: "Reset password" })).toHaveAttribute(
      "href",
      "/reset-password",
    );
    expect(refreshEmailVerified).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown mode", "?mode=signIn&oobCode=x"],
    ["no code", "?mode=resetPassword"],
  ])("says the link is not valid for %s", async (_, query) => {
    openLink(query);

    expect(await screen.findByText("This link is not valid")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to log in" })).toHaveAttribute("href", "/login");
    expect(verifyResetCode).not.toHaveBeenCalled();
    expect(applyEmailActionCode).not.toHaveBeenCalled();
  });
});
