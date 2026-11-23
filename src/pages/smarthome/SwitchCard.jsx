import { Alert } from "../../components/Alert";
import { useTranslation } from "../../i18n.js";
import { TablerIcon } from "../../components/TablerIcon";

export function SwitchCard({ item, pending, error, onToggle }) {
  const { t } = useTranslation();
  // "Switch name - group": the channel's name from the Aqara app, then the device it belongs to.
  // Without a name, a device with several channels falls back to "Channel N".
  const channelName =
    item.label ||
    (item.channels > 1 ? t("Channel {{n}}", { n: item.channel }) : null);
  const title = channelName ? `${channelName} - ${item.name}` : item.name;
  const unknown = item.on === null;
  const isActive = item.on === true && item.online;
  const disabled = !item.online || unknown || pending;

  return (
    <article
      className={`card border bg-base-100 shadow-sm ${
        isActive ? "border-primary/30" : "border-base-content/10"
      }`}
    >
      <div className="card-body gap-2 p-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
              isActive
                ? "bg-primary/15 text-primary"
                : "bg-base-200 text-base-content/50"
            }`}
          >
            <TablerIcon
              icon={item.on ? "toggle-right" : "toggle-left"}
              className="size-6"
            />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-base-content">{title}</h3>
            <p className="truncate text-sm text-base-content/60">
              {!item.online
                ? t("Offline")
                : unknown
                  ? t("Status unknown")
                  : item.on
                    ? t("On")
                    : t("Off")}
            </p>
          </div>
          {pending ? (
            <span
              className="loading loading-spinner loading-sm text-primary"
              role="status"
              aria-label={t("Loading")}
            />
          ) : (
            <input
              type="checkbox"
              className="switch switch-primary"
              checked={item.on === true}
              disabled={disabled}
              aria-label={t("Turn {{name}} on or off", { name: title })}
              onChange={() => onToggle(item)}
            />
          )}
        </div>
        {!item.online && (
          <Alert
            type="warning"
            showIcon
            message={t("Can't reach this device. Check its Wi-Fi and power.")}
          />
        )}
        {error && (
          <Alert
            type="error"
            showIcon
            message={t("Couldn't switch it. Try again.")}
          />
        )}
        {error?.message && (
          <p className="break-words text-xs text-base-content/60">
            {t("Details: {{message}}", { message: error.message })}
          </p>
        )}
      </div>
    </article>
  );
}
