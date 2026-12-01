import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Alert } from "../../components/Alert.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { getLocale, useTranslation } from "../../i18n.js";
import { updateMyLights, updateMyStatus } from "../../services/firebase";
import { ROUTINES } from "../../services/routines/routines.js";
import { loadAqaraSwitches, setSwitches } from "../../store/aqaraSlice.js";
import { MyLightsDialog } from "./MyLightsDialog.jsx";

const NO_LIGHTS = [];

export function QuickActionsCard() {
  const { t } = useTranslation();
  const locale = getLocale();
  const dispatch = useDispatch();
  const uid = useSelector((state) => state.auth.user?.uid);
  const members = useSelector((state) => state.members);
  const lights = members.byId[uid]?.lights ?? NO_LIGHTS;
  const aqara = useSelector((state) => state.aqara);
  const [picking, setPicking] = useState(false);
  const [saveError, setSaveError] = useState(null);
  // What the last tap did to the lights: null, { done, total, on } or { retry }.
  const [outcome, setOutcome] = useState(null);

  const switching = aqara.batchId !== null;
  const noList = aqara.switches.length === 0;
  const waiting =
    members.loading ||
    (lights.length > 0 && noList && ["idle", "loading"].includes(aqara.status));

  const switchLights = async (on) => {
    const results = await dispatch(
      setSwitches({ changes: lights.map((id) => ({ id, on })) }),
    ).unwrap();
    // An offline switch never counts as done, even if the write was accepted.
    setOutcome({
      on,
      total: lights.length,
      done: results.filter((result) => result.ok && result.item.online).length,
    });
  };

  // The status is not awaited, as in the status picker: the write does not settle
  // offline. No note is sent, so the note about the earlier status is cleared.
  const run = ({ status, lightsOn }) => {
    setSaveError(null);
    setOutcome(null);
    updateMyStatus({ key: status }).catch((err) => {
      console.error("Could not save your status:", err);
      setSaveError("Could not save your status. Please try again.");
    });
    if (!lights.length) return;
    if (aqara.status === "failed" && noList) {
      setOutcome({ retry: lightsOn });
      return;
    }
    switchLights(lightsOn);
  };

  const retry = async (on) => {
    setOutcome(null);
    const load = await dispatch(loadAqaraSwitches());
    if (load.error) setOutcome({ retry: on });
    else await switchLights(on);
  };

  const saveLights = (ids) => {
    setPicking(false);
    setSaveError(null);
    setOutcome(null);
    updateMyLights(ids).catch((err) => {
      console.error("Could not save your lights:", err);
      setSaveError("lights.saveFailed");
    });
  };

  const note = switching
    ? t("lights.working")
    : waiting
      ? t("lights.waiting")
      : null;

  return (
    <section className="card mt-4 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-4">
        <div>
          <h2 className="card-title text-base">{t("Quick actions")}</h2>
          <p className="text-sm text-base-content/60">
            {t("Tap to set your status and lights")}
          </p>
        </div>
        {saveError && <Alert type="error" message={t(saveError)} />}
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(ROUTINES).map(([id, routine]) => (
            <button
              key={id}
              type="button"
              className="btn btn-soft btn-primary h-auto min-h-18 min-w-0 flex-col gap-1.5 px-2 py-3 text-xs [--btn-fg:var(--color-primary-readable)]"
              disabled={switching || waiting}
              onClick={() => run(routine)}
            >
              <TablerIcon icon={routine.icon} className="size-5" />
              <span className="text-center whitespace-normal">
                {t(routine.labelKey)}
              </span>
            </button>
          ))}
        </div>
        {note && (
          <p className="text-sm text-base-content/60" role="status">
            {note}
          </p>
        )}
        {!switching && outcome?.total && (
          <Alert
            type={outcome.done === outcome.total ? "success" : "warning"}
            message={t(outcome.on ? "lights.resultOn" : "lights.resultOff", {
              done: outcome.done.toLocaleString(locale),
              total: outcome.total.toLocaleString(locale),
            })}
          />
        )}
        {outcome?.retry !== undefined && (
          <Alert
            type="error"
            message={t("lights.unchanged")}
            action={
              <button
                type="button"
                className="btn btn-sm btn-error"
                onClick={() => retry(outcome.retry)}
              >
                {t("Retry")}
              </button>
            }
          />
        )}
        {members.error ? (
          <Alert type="warning" message={t("lights.loadFailed")} />
        ) : (
          !members.loading && (
            <button
              type="button"
              className="btn btn-sm btn-text btn-primary self-start [--btn-fg:var(--color-primary-readable)]"
              disabled={switching}
              onClick={() => setPicking(true)}
            >
              <TablerIcon icon="bulb" className="size-4" />
              {lights.length
                ? t("lights.mine", { n: lights.length.toLocaleString(locale) })
                : t("lights.choose")}
            </button>
          )
        )}
        {picking && (
          <MyLightsDialog
            lights={lights}
            onSave={saveLights}
            onClose={() => setPicking(false)}
          />
        )}
      </div>
    </section>
  );
}
