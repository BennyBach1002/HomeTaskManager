import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallPage } from "../InstallPage";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const ZALO =
  "Mozilla/5.0 (Linux; Android 13; SM-A536E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Zalo android/12100626 ZaloTheme/light ZaloLanguage/vn";
const DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function onDevice(userAgent, { maxTouchPoints = 5, standalone = false } = {}) {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
  window.matchMedia = vi.fn((query) => ({
    matches: standalone && query === "(display-mode: standalone)",
  }));
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/install"]}>
      <Routes>
        <Route path="/install" element={<InstallPage />} />
        <Route path="/" element={<div>home page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

// Chrome's install offer, answered with outcome when it is shown.
function offerInstall(outcome = "dismissed") {
  const event = new Event("beforeinstallprompt");
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

const LINK = `${window.location.origin}/install`;
const menuSteps = () => screen.queryByText("Tap the browser menu (three dots).");
const installButton = () => screen.queryByRole("button", { name: "Install" });

beforeEach(() => window.history.pushState({}, "", "/install"));
afterEach(() => {
  delete navigator.userAgent;
  delete navigator.maxTouchPoints;
  delete window.matchMedia;
  vi.restoreAllMocks();
  window.history.pushState({}, "", "/");
});

describe("InstallPage", () => {
  it("sends the installed app to Home", () => {
    onDevice(IPHONE, { standalone: true });
    renderPage();
    expect(screen.getByText("home page")).toBeInTheDocument();
  });

  it("walks an iPhone through Share, Add to Home Screen and Add", () => {
    onDevice(IPHONE);
    renderPage();

    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
      "1Tap the Share button.",
      "2Scroll down and tap Add to Home Screen.",
      "3Tap Add.",
    ]);
    expect(
      screen.getByText("No Add to Home Screen option? Open this page in Safari and try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue in the browser" })).toHaveAttribute("href", "/");
  });

  it("asks a Zalo reader to open the page in a browser and copies the link", async () => {
    onDevice(ZALO);
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole("heading", { name: "Open this page in your browser" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(LINK);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue in the browser" })).toHaveAttribute("href", "/");
  });

  it("keeps the link on screen to copy by hand when the clipboard refuses", async () => {
    onDevice(ZALO);
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    renderPage();

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not copy the link. Select it and copy it yourself.",
    );
    expect(screen.getByText(LINK)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });

  it("asks a desktop reader to open the link on a phone", async () => {
    onDevice(DESKTOP, { maxTouchPoints: 0 });
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole("heading", { name: "Open this link on your phone" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await navigator.clipboard.readText()).toBe(LINK);
  });
});

// The install offer is kept for the whole page load, as in the browser, so these tests
// share it. The two that need no offer at mount run first. Every later test makes its
// own offer, which replaces any earlier one.
describe("InstallPage on Android", () => {
  beforeEach(() => onDevice(ANDROID));

  it("shows the menu steps when Chrome has made no offer", () => {
    renderPage();
    expect(menuSteps()).toBeInTheDocument();
    expect(installButton()).not.toBeInTheDocument();
  });

  it("shows Install when the offer arrives after the page opened", () => {
    renderPage();
    expect(installButton()).not.toBeInTheDocument();

    offerInstall();

    expect(installButton()).toBeInTheDocument();
    expect(menuSteps()).not.toBeInTheDocument();
  });

  it("falls back to the menu steps after the dialog is cancelled", async () => {
    const offer = offerInstall("dismissed");
    const user = userEvent.setup();
    renderPage();

    await user.click(installButton());

    expect(offer.prompt).toHaveBeenCalledTimes(1);
    expect(installButton()).not.toBeInTheDocument();
    expect(menuSteps()).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue in the browser" })).toHaveAttribute("href", "/");
  });

  it("falls back to the menu steps when the browser refuses to show the dialog", async () => {
    const offer = offerInstall();
    offer.prompt.mockRejectedValue(new DOMException("Not allowed", "NotAllowedError"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await user.click(installButton());

    expect(menuSteps()).toBeInTheDocument();
  });

  it("says to open the app from its icon after the install is accepted", async () => {
    offerInstall("accepted");
    const user = userEvent.setup();
    renderPage();

    await user.click(installButton());

    expect(await screen.findByRole("heading", { name: "The app is installed" })).toBeInTheDocument();
    expect(
      screen.getByText("Open it from the new icon on your home screen. You can close this page."),
    ).toBeInTheDocument();
    expect(installButton()).not.toBeInTheDocument();
  });

  it("says the app is installed when it was installed from the browser menu", () => {
    offerInstall();
    renderPage();
    expect(installButton()).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

    expect(screen.getByRole("heading", { name: "The app is installed" })).toBeInTheDocument();
    expect(installButton()).not.toBeInTheDocument();
  });
});
