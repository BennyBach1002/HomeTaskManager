import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "../../store/authSlice";

// Never touch real Firebase: the barrel is replaced wholesale.
vi.mock("../../services/firebase", () => ({ signOutUser: vi.fn() }));

import { signOutUser } from "../../services/firebase";
import { ErrorScreen } from "../ErrorScreen";

function renderScreen(props) {
  const store = configureStore({ reducer: { auth: authReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/broken"]}>
        <Routes>
          <Route path="/broken" element={<ErrorScreen {...props} />} />
          <Route path="/login" element={<div>login page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
}

describe("ErrorScreen", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the error message", () => {
    renderScreen({ message: "Firestore is down" });
    expect(screen.getByText("Firestore is down")).toBeInTheDocument();
    expect(screen.getByRole("heading")).toBeInTheDocument();
  });

  it("calls onRetry from the refresh button", async () => {
    const onRetry = vi.fn();
    renderScreen({ message: "x", onRetry });
    const [refresh] = screen.getAllByRole("button");
    await userEvent.click(refresh);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("signs out, clears the auth user and goes to login", async () => {
    signOutUser.mockResolvedValue();
    const store = renderScreen({ message: "x", onRetry: vi.fn() });
    await userEvent.click(screen.getAllByRole("button")[1]);
    expect(await screen.findByText("login page")).toBeInTheDocument();
    expect(signOutUser).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.status).toBe("unauthenticated");
  });

  it("shows a second alert and re-enables the button when sign-out fails", async () => {
    signOutUser.mockRejectedValue(new Error("network"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    renderScreen({ message: "x", onRetry: vi.fn() });
    const signOutButton = screen.getAllByRole("button")[1];
    await userEvent.click(signOutButton);
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(2));
    expect(signOutButton).toBeEnabled();
    expect(screen.queryByText("login page")).not.toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
