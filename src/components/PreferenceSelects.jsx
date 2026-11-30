import { useDispatch, useSelector } from "react-redux";
import { LANGUAGE_NAMES, LANGUAGES } from "../data/appPreferences.js";
import { themeOptions } from "../data/themeOptions.js";
import { useTranslation } from "../i18n.js";
import { setTheme } from "../store/themeSlice.js";

// i18n.js saves the language, and App.jsx applies and saves the theme.
function LanguageSelect({ className = "" }) {
  const { t, i18n } = useTranslation();
  const language = LANGUAGES.includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : "en";
  return (
    <select
      className={`select ${className}`}
      value={language}
      aria-label={t("Language")}
      onChange={(event) => i18n.changeLanguage(event.target.value)}
    >
      {LANGUAGES.map((code) => (
        <option key={code} value={code}>
          {LANGUAGE_NAMES[code]}
        </option>
      ))}
    </select>
  );
}

function ThemeSelect({ className = "" }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.mode);
  return (
    <select
      className={`select ${className}`}
      value={theme}
      aria-label={t("App theme")}
      onChange={(event) => dispatch(setTheme(event.target.value))}
    >
      {themeOptions.map(({ id, label }) => (
        <option key={id} value={id}>
          {t(label)}
        </option>
      ))}
    </select>
  );
}

export { LanguageSelect, ThemeSelect };
