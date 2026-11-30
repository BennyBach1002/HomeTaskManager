import { useState } from "react";
import { Alert } from "../../components/Alert.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";
import { updateMyStatus } from "../../services/firebase";
import { ROUTINES } from "../../services/routines/routines.js";

export function QuickActionsCard() {
  const { t } = useTranslation();
  const [saveFailed, setSaveFailed] = useState(false);

  // Not awaited, as in the status picker: the write does not settle offline.
  // No note is sent, so the note about the earlier status is cleared.
  const run = ({ status }) => {
    setSaveFailed(false);
    updateMyStatus({ key: status }).catch((err) => {
      console.error("Could not save your status:", err);
      setSaveFailed(true);
    });
  };

  return (
    <section className="card mt-4 bg-base-100 shadow-sm">
      <div className="card-body gap-4 p-4">
        <div>
          <h2 className="card-title text-base">{t("Quick actions")}</h2>
          <p className="text-sm text-base-content/60">
            {t("Tap to set your status")}
          </p>
        </div>
        {saveFailed && (
          <Alert
            type="error"
            message={t("Could not save your status. Please try again.")}
          />
        )}
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(ROUTINES).map(([id, routine]) => (
            <button
              key={id}
              type="button"
              className="btn btn-soft btn-primary h-auto min-h-18 min-w-0 flex-col gap-1.5 px-2 py-3 text-xs [--btn-fg:var(--color-primary-readable)]"
              onClick={() => run(routine)}
            >
              <TablerIcon icon={routine.icon} className="size-5" />
              <span className="text-center whitespace-normal">
                {t(routine.labelKey)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
