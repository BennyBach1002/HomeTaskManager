import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "../../i18n.js";
import TablerIcon from "../../components/TablerIcon";
import {
  loadAqaraSwitches,
  toggleAqaraSwitch,
} from "../../store/aqaraSlice";

function errorMessage(t, error) {
  if (error?.code === "not-authorized") {
    return t("Aqara isn't linked yet. Run IoT/aqara-setup.mjs, then reload.");
  }
  if (error?.code === "unreachable") {
    return t("Can't reach the Aqara service.");
  }
  if (["not-configured", "no-household", "firestore-error"].includes(error?.code)) {
    return t("The Smart home server isn't set up correctly.");
  }
  if (error?.code === "unauthenticated") {
    return t("Sign in again to use the switches.");
  }
  return t("Aqara returned an error. Try again.");
}

function SwitchCard({ item, pending, error, onToggle }) {
  const { t } = useTranslation();
  const label =
    item.channels > 1
      ? `${item.name} · ${t("Channel {{n}}", { n: item.channel })}`
      : item.name;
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
            <h3 className="truncate font-semibold text-base-content">{label}</h3>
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
              aria-label={t("Turn {{name}} on or off", { name: label })}
              onChange={() => onToggle(item)}
            />
          )}
        </div>
        {!item.online && (
          <p className="flex items-center gap-2 text-sm text-warning">
            <TablerIcon icon="wifi-off" className="size-4" />
            {t("Can't reach this device. Check its Wi-Fi and power.")}
          </p>
        )}
        {error && (
          <p className="flex items-center gap-2 text-sm text-error" role="alert">
            <TablerIcon icon="alert-circle" className="size-4 shrink-0" />
            {t("Couldn't switch it. Try again.")}
          </p>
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

export function AqaraSwitches() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { switches, status, error, pending, toggleErrors } = useSelector(
    (state) => state.aqara,
  );

  useEffect(() => {
    dispatch(loadAqaraSwitches());
  }, [dispatch]);

  const reload = () => dispatch(loadAqaraSwitches());
  const handleToggle = (item) =>
    dispatch(
      toggleAqaraSwitch({
        id: item.id,
        did: item.did,
        endpointId: item.endpointId,
        on: !item.on,
      }),
    );

  let body;
  if (status === "idle" || (status === "loading" && switches.length === 0)) {
    body = (
      <div
        className="flex flex-col gap-2"
        role="status"
        aria-label={t("Loading")}
        aria-busy="true"
      >
        <div className="skeleton skeleton-animated h-20 w-full rounded-2xl" />
      </div>
    );
  } else if (status === "failed" && switches.length === 0) {
    body = (
      <div className="card bg-base-100 shadow-sm">
        <div className="card-body items-center gap-3 p-6 text-center">
          <p className="text-sm text-error" role="alert">
            {errorMessage(t, error)}
          </p>
          {error?.message && (
            <p className="break-words text-xs text-base-content/60">
              {t("Details: {{message}}", { message: error.message })}
            </p>
          )}
          <button type="button" className="btn btn-soft btn-sm" onClick={reload}>
            {t("Retry")}
          </button>
        </div>
      </div>
    );
  } else if (switches.length === 0) {
    body = (
      <div className="card bg-base-100 shadow-sm">
        <div className="card-body items-center gap-3 p-6 text-center">
          <p className="text-sm text-base-content/60">
            {t(
              "No Aqara switches found. Add one in the Aqara Home app, then refresh.",
            )}
          </p>
          <button type="button" className="btn btn-soft btn-sm" onClick={reload}>
            {t("Refresh")}
          </button>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {switches.map((item) => (
          <SwitchCard
            key={item.id}
            item={item}
            pending={Boolean(pending[item.id])}
            error={toggleErrors[item.id]}
            onToggle={handleToggle}
          />
        ))}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-label={t("Aqara switches")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-base-content">
          {t("Aqara switches")}
        </h2>
        <span className="badge badge-soft badge-success">{t("Live")}</span>
      </div>
      {body}
    </section>
  );
}
