import { useState } from "react";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { useTranslation } from "../../i18n.js";
import {
  MEMBER_STATUSES,
  STATUS_NOTE_MAX,
} from "../../services/members/status.js";

export function StatusDialog({ status, onSave, onClose }) {
  const { t } = useTranslation();
  const [key, setKey] = useState(status?.key ?? null);
  const [note, setNote] = useState(status?.note ?? "");

  const submit = (event) => {
    event.preventDefault();
    if (key) onSave({ key, note });
  };

  return (
    <FormDialog title={t("Your status")} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(MEMBER_STATUSES).map(([value, meta]) => (
            <button
              key={value}
              type="button"
              className={`btn ${key === value ? "btn-primary" : "btn-soft"}`}
              aria-pressed={key === value}
              onClick={() => setKey(value)}
            >
              <TablerIcon icon={meta.icon} className="size-5" />
              {t(meta.labelKey)}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm text-base-content">
          {t("Note (optional)")}
          <input
            type="text"
            className="input w-full text-base"
            value={note}
            maxLength={STATUS_NOTE_MAX}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!key}>
          {t("Save")}
        </button>
      </form>
    </FormDialog>
  );
}
