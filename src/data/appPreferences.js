// The app languages and themes, in one place. The theme slice, the language picker and the
// AI chat's tool schemas all read these, so a new value cannot be missed in one of them.
// Keep this file free of imports: the Node chat endpoint loads it too.

export const LANGUAGE_NAMES = {
  en: "English",
  vi: "Tiếng Việt",
  "zh-CN": "简体中文",
};

export const LANGUAGES = Object.keys(LANGUAGE_NAMES);

export const THEMES = ["light", "black", "dark", "spotify", "valorant", "ghibli"];
