import { useState } from "react";
import { useSelector } from "react-redux";
import { Alert } from "../../components/Alert.jsx";
import { i18n, useTranslation } from "../../i18n.js";
import { disablePush, enablePush, getPushState } from "../../services/firebase/index.js";

const stateHints = {
  needsInstall:
    "On iPhone, add the app to your Home Screen first. In Safari, tap Share, then Add to Home Screen, and open the app from the new icon.",
  unsupported: "This browser cannot receive alerts.",
  notConfigured: "Alerts are not set up yet.",
  blocked: "Alerts are blocked. Allow notifications for this app in your phone settings.",
};

function PushAlertsCard() {
  const { t } = useTranslation();
  const uid = useSelector((state) => state.auth.user?.uid);
  const [pushState, setPushState] = useState(() => getPushState(uid));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hint = stateHints[pushState];

  const handleToggle = async () => {
    setBusy(true);
    setError("");
    try {
      if (pushState === "on") {
        await disablePush(uid);
        setPushState("off");
      } else {
        setPushState(await enablePush(uid, i18n.resolvedLanguage || "en"));
      }
    } catch (toggleError) {
      console.error("Could not change phone alerts:", toggleError);
      setError(t("Could not change alerts. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card card-hover bg-base-100">
      <div className="card-body gap-3 p-4">
        <label className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-medium text-base-content">
              {t("Alerts on this phone")}
            </span>
            <span className="block text-sm text-base-content/60">
              {t("Allow this device to receive household alerts")}
            </span>
          </span>
          {busy && <span className="loading loading-spinner loading-sm ml-auto" aria-hidden="true" />}
          <input
            className="switch switch-primary shrink-0"
            type="checkbox"
            role="switch"
            aria-label={t("Alerts on this phone")}
            checked={pushState === "on"}
            disabled={busy || Boolean(hint)}
            onChange={handleToggle}
          />
        </label>
        {hint && <p className="text-sm text-base-content/70">{t(hint)}</p>}
        {error && <Alert type="error" message={error} />}
      </div>
    </section>
  );
}

export { PushAlertsCard };
