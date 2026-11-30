import { useSyncExternalStore } from "react";

// Chrome's install offer for the whole page load. main.jsx imports this module so the
// listeners exist before the lazy install page loads, because beforeinstallprompt can
// fire first. prompt is the saved event, which can be shown once. installed is true
// after the browser reports an install.
let state = { prompt: null, installed: false };
const listeners = new Set();

function setState(next) {
  state = next;
  listeners.forEach((listener) => listener());
}

// The default is left alone, so Chrome keeps its own install banner as before.
// Chrome only offers an install while the app is not installed.
window.addEventListener("beforeinstallprompt", (event) => {
  setState({ prompt: event, installed: false });
});
window.addEventListener("appinstalled", () => {
  setState({ prompt: null, installed: true });
});

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;

export function useInstallPrompt() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

// Shows Chrome's install dialog. A cancel, or a browser that refuses, leaves no offer,
// so the page falls back to the menu steps.
export async function promptInstall() {
  const event = state.prompt;
  if (!event) return;
  setState({ ...state, prompt: null });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") setState({ prompt: null, installed: true });
  } catch (error) {
    console.error("Could not show the install prompt:", error);
  }
}
