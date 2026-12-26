import { Alert } from "../../components/Alert";
import { TablerIcon } from "../../components/TablerIcon";
import { useTranslation } from "../../i18n.js";
import {
  AC_MAX_TEMP,
  AC_MIN_TEMP,
  AC_MODES,
  AC_WINDS,
  useTuyaAcCommand,
} from "./useTuyaAcCommand.js";

// AC controls that sit directly on a room's surface. action is shown next to the switch.
export function AcPanel({ ac, onChange, action }) {
  const { t } = useTranslation();
  const { on, disabled, pending, error, send } = useTuyaAcCommand(ac, onChange);
  const active = on && ac.online;

  const step = (delta, icon, label) => (
    <button
      type="button"
      className="btn btn-circle size-14 border-transparent bg-base-content/10 text-base-content hover:border-transparent hover:bg-base-content/15"
      aria-label={label}
      disabled={
        disabled ||
        !on ||
        ac.temp + delta < AC_MIN_TEMP ||
        ac.temp + delta > AC_MAX_TEMP
      }
      onClick={() => send("temp", ac.temp + delta)}
    >
      <TablerIcon icon={icon} className="size-6" />
    </button>
  );

  const segments = (code, label, options) => (
    <fieldset className="min-w-0" disabled={disabled || !on}>
      <legend className="mb-1.5 text-xs text-base-content/60">{label}</legend>
      <div className="flex rounded-full bg-base-content/5 p-1">
        {options.map((option, index) => {
          const selected = ac[code] === index;
          return (
            <button
              key={option}
              type="button"
              className={`min-h-11 min-w-0 flex-1 rounded-full px-1 text-xs font-medium transition-colors ${
                selected
                  ? "bg-primary text-primary-content"
                  : "text-base-content/70"
              }`}
              aria-pressed={selected}
              onClick={() => !selected && send(code, index)}
            >
              {t(option)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium text-base-content">{ac.name}</h3>
          <p className="text-sm text-base-content/60">
            {!ac.online ? t("Offline") : on ? t("On") : t("Off")}
          </p>
        </div>
        {pending && (
          <span
            className="loading loading-spinner loading-sm text-primary"
            role="status"
            aria-label={t("Loading")}
          />
        )}
        <input
          type="checkbox"
          className="switch switch-primary"
          checked={on}
          disabled={disabled}
          aria-label={t("Turn {{name}} on or off", { name: ac.name })}
          onChange={() => send("power", on ? 0 : 1)}
        />
        {action}
      </div>
      <div className="flex items-center justify-center gap-4 py-2 sm:gap-8">
        {step(-1, "minus", t("Lower temperature"))}
        <span
          className={`min-w-28 text-center text-6xl font-light tracking-tight tabular-nums ${
            active ? "text-base-content" : "text-base-content/50"
          }`}
        >
          {ac.temp}°
        </span>
        {step(1, "plus", t("Raise temperature"))}
      </div>
      <div className={`flex flex-col gap-3 ${active ? "" : "opacity-50"}`}>
        {segments("mode", t("Mode"), AC_MODES)}
        {segments("wind", t("Fan speed"), AC_WINDS)}
      </div>
      {error && (
        <Alert type="error" showIcon>
          {t("Couldn't send the command. Try again.")}
          <span className="block text-xs">
            {t("Details: {{message}}", { message: error.message })}
          </span>
        </Alert>
      )}
      <p className="text-xs text-base-content/60">
        {t("Infrared is one way: this shows the last command sent, not what the AC reports.")}
      </p>
    </div>
  );
}
