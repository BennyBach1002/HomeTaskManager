import { useId } from "react";
import { TablerIcon } from "../../components/TablerIcon";
import { useTranslation } from "../../i18n.js";
import { switchTitle } from "../../services/smarthome/rooms";

// A switch as one button: pressing the tile toggles it. action sits in the top corner.
export function SwitchTile({ item, pending, error, onToggle, action }) {
  const { t } = useTranslation();
  const id = useId();
  const unknown = item.on === null;
  const active = item.on === true && item.online;

  return (
    <div className="relative">
      <button
        type="button"
        className={`flex w-full flex-col gap-3 rounded-2xl p-3 text-left transition-colors ${
          active ? "bg-primary/15" : "bg-base-content/5"
        }`}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-status`}
        aria-pressed={active}
        disabled={!item.online || unknown || pending}
        onClick={() => onToggle(item)}
      >
        <span
          className={`flex size-10 items-center justify-center rounded-full ${
            active
              ? "bg-primary text-primary-content"
              : "bg-base-content/10 text-base-content/60"
          }`}
        >
          {pending ? (
            <span
              className="loading loading-spinner loading-sm"
              role="status"
              aria-label={t("Loading")}
            />
          ) : (
            <TablerIcon
              icon={item.on ? "toggle-right" : "toggle-left"}
              className="size-6"
            />
          )}
        </span>
        <span className="w-full min-w-0">
          <span
            id={`${id}-name`}
            className="line-clamp-2 break-words text-sm font-medium text-base-content"
          >
            {switchTitle(item, t)}
          </span>
          <span
            id={`${id}-status`}
            className="block truncate text-sm text-base-content/60"
          >
            {!item.online
              ? t("Offline")
              : unknown
                ? t("Status unknown")
                : item.on
                  ? t("On")
                  : t("Off")}
          </span>
        </span>
      </button>
      {action && <div className="absolute top-2 right-2">{action}</div>}
      {error && (
        <p className="mt-1.5 break-words px-1 text-xs text-error" role="alert">
          {t("Couldn't switch it. Try again.")}
          {error.message && (
            <span className="block text-base-content/60">
              {t("Details: {{message}}", { message: error.message })}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
