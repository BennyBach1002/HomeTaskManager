import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../services/firebase", () => ({ resetPassword: vi.fn() }));

import { authReducer, setAuthUser } from "../../../store/authSlice";
import { themeReducer } from "../../../store/themeSlice";
import { ResetPasswordPage } from "../ResetPasswordPage";

function renderAs(user) {
  const store = configureStore({ reducer: { auth: authReducer, theme: themeReducer } });
  store.dispatch(setAuthUser(user));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ResetPasswordPage />
      </MemoryRouter>
    </Provider>,
  );
}

describe("ResetPasswordPage", () => {
  it("fills in the signed-in address and links back to Profile", () => {
    renderAs({ uid: "u1", email: "a@b.co" });
    expect(screen.getByRole("textbox")).toHaveValue("a@b.co");
    expect(screen.getByRole("link", { name: "Back to profile" })).toHaveAttribute("href", "/profile");
  });

  it("starts empty for a guest and links back to log in", () => {
    renderAs(null);
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("link", { name: "Back to log in" })).toHaveAttribute("href", "/login");
  });
});
