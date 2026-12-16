import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Never touch real Firebase. Nobody is signed in.
vi.mock("../services/firebase", () => ({
  observeAuthState: vi.fn((onChange) => {
    onChange(null);
    return () => {};
  }),
  getUserProfile: vi.fn(),
  ensureDueSoonNotification: vi.fn(),
  refreshPush: vi.fn(async () => {}),
  observeExpenses: vi.fn(() => () => {}),
  observeHouseholdMembers: vi.fn(() => () => {}),
  observeMeterReadings: vi.fn(() => () => {}),
  observeNotifications: vi.fn(() => () => {}),
  observeTasks: vi.fn(() => () => {}),
  observeDocuments: vi.fn(() => () => {}),
  signOutUser: vi.fn(),
  loginWithEmail: vi.fn(),
  registerWithEmail: vi.fn(),
  resetPassword: vi.fn(),
  sendVerificationEmail: vi.fn(),
  refreshEmailVerified: vi.fn(),
  verifyResetCode: vi.fn(),
  confirmNewPassword: vi.fn(),
  applyEmailActionCode: vi.fn(),
}));

// heic2any needs a browser Worker, which jsdom does not have.
vi.mock("../services/images/heic.js", () => ({
  isHeicFile: vi.fn(),
  convertHeicToJpeg: vi.fn(),
}));

import { App } from "../App";

const openAt = (path) => {
  window.history.pushState({}, "", path);
  render(<App />);
};

afterEach(() => window.history.pushState({}, "", "/"));

describe("App for a signed-out visitor", () => {
  it("loads the lazy login page", async () => {
    openAt("/login");
    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("loads the lazy register page", async () => {
    openAt("/register");
    expect(await screen.findByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  it("loads the lazy reset password page", async () => {
    openAt("/reset-password");
    expect(await screen.findByRole("button", { name: "Send reset link" })).toBeInTheDocument();
  });

  it("sends a signed-out visitor from a private page to the login page", async () => {
    openAt("/tasks");
    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/login");
  });
});
