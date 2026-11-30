import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it } from "vitest";
import { i18n } from "../../../i18n.js";
import { setTheme, themeReducer } from "../../../store/themeSlice";
import { AuthPageLayout } from "../AuthPageLayout";

function renderLayout(theme = "black") {
  const store = configureStore({ reducer: { theme: themeReducer } });
  store.dispatch(setTheme(theme));
  render(
    <Provider store={store}>
      <AuthPageLayout title="Log in" description="Use your email.">
        <button type="submit">Log in</button>
      </AuthPageLayout>
    </Provider>,
  );
  return store;
}

afterEach(() => i18n.changeLanguage("en"));

describe("AuthPageLayout settings", () => {
  it.each([
    ["Tiếng Việt", "vi", "Chào mừng bạn về nhà"],
    ["简体中文", "zh-CN", "欢迎回家"],
  ])("switches the sign-in screen to %s", async (name, code, welcome) => {
    const user = userEvent.setup();
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox", { name: "Language" }), name);

    expect(i18n.resolvedLanguage).toBe(code);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(welcome);
    expect(window.localStorage.getItem("app-language")).toBe(code);
  });

  it("switches back to English", async () => {
    await i18n.changeLanguage("vi");
    const user = userEvent.setup();
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox", { name: "Ngôn ngữ" }), "English");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome home");
  });

  it.each([
    ["Light", "light"],
    ["Black", "black"],
    ["Dark", "dark"],
    ["Ghibli", "ghibli"],
    ["Spotify", "spotify"],
    ["Valorant", "valorant"],
  ])("applies the %s theme", async (name, mode) => {
    const user = userEvent.setup();
    // Start on another theme, so every choice is a change.
    const store = renderLayout(mode === "light" ? "dark" : "light");

    await user.selectOptions(screen.getByRole("combobox", { name: "App theme" }), name);

    expect(store.getState().theme.mode).toBe(mode);
    expect(screen.getByRole("combobox", { name: "App theme" })).toHaveValue(mode);
  });
});
