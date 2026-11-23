import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The initial theme is read from localStorage at import time, so re-import per test.
async function loadSlice() {
  vi.resetModules();
  return import("../themeSlice");
}

describe("theme slice", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("defaults to the black theme", async () => {
    const { themeReducer: reducer } = await loadSlice();
    expect(reducer(undefined, { type: "@@init" }).mode).toBe("black");
  });

  it("restores a saved, valid theme", async () => {
    window.localStorage.setItem("app-theme", "ghibli");
    const { themeReducer: reducer } = await loadSlice();
    expect(reducer(undefined, { type: "@@init" }).mode).toBe("ghibli");
  });

  it("ignores an unknown saved theme", async () => {
    window.localStorage.setItem("app-theme", "neon");
    const { themeReducer: reducer } = await loadSlice();
    expect(reducer(undefined, { type: "@@init" }).mode).toBe("black");
  });

  it("falls back to black when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { themeReducer: reducer } = await loadSlice();
    expect(reducer(undefined, { type: "@@init" }).mode).toBe("black");
    expect(errorSpy).toHaveBeenCalled();
  });

  it("setTheme replaces the mode", async () => {
    const { themeReducer: reducer, setTheme } = await loadSlice();
    expect(reducer({ mode: "black" }, setTheme("spotify")).mode).toBe("spotify");
  });

  it("toggleTheme flips light and dark, and sends any non-light theme to light", async () => {
    const { themeReducer: reducer, toggleTheme } = await loadSlice();
    expect(reducer({ mode: "light" }, toggleTheme()).mode).toBe("dark");
    expect(reducer({ mode: "dark" }, toggleTheme()).mode).toBe("light");
    expect(reducer({ mode: "ghibli" }, toggleTheme()).mode).toBe("light");
  });
});
