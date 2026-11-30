import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase: the barrel is replaced wholesale.
vi.mock("../../../services/firebase", () => ({ loginWithEmail: vi.fn() }));

import { loginWithEmail } from "../../../services/firebase";
import { themeReducer } from "../../../store/themeSlice";
import { LoginPage } from "../LoginPage";

function renderLogin() {
  render(
    <Provider store={configureStore({ reducer: { theme: themeReducer } })}>
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>home page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

async function submitCredentials(user) {
  await user.type(screen.getByLabelText("Email address"), "me@example.com");
  await user.type(screen.getByLabelText("Password"), "secret1");
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginPage sign-in", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it("stays pending after Firebase accepts the password", async () => {
    loginWithEmail.mockResolvedValue({});
    const user = userEvent.setup();
    renderLogin();

    await submitCredentials(user);

    // Signed in at Firebase, but the app has not loaded the profile yet: the
    // button must not flash back to normal, and the page must not bounce away.
    const pending = await screen.findByRole("button", { name: "Signing in…" });
    expect(pending).toBeDisabled();
    expect(screen.queryByText("home page")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveValue("me@example.com");
  });

  it("shows the error and gives the form back when sign-in fails", async () => {
    loginWithEmail.mockRejectedValue({ code: "auth/invalid-credential" });
    const user = userEvent.setup();
    renderLogin();

    await submitCredentials(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email or password is incorrect.",
    );
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("gives the form back if the profile never loads", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    loginWithEmail.mockResolvedValue({});
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderLogin();

    await submitCredentials(user);
    expect(
      await screen.findByRole("button", { name: "Signing in…" }),
    ).toBeDisabled();

    await act(async () => {
      vi.advanceTimersByTime(10000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Signing in is taking longer than usual. Please try again.",
    );
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });
});
