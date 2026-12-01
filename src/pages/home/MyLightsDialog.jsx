import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Alert } from "../../components/Alert.jsx";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { useTranslation } from "../../i18n.js";
import {
  groupSwitchesByRoom,
  switchTitle,
} from "../../services/smarthome/rooms.js";
import { loadAqaraSwitches } from "../../store/aqaraSlice.js";

// Picks which switches the quick actions control, listed by Aqara room.
export function MyLightsDialog({ lights, onSave, onClose }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { switches, status } = useSelector((state) => state.aqara);
  const [picked, setPicked] = useState(() => new Set(lights));

  const toggle = (id) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // Only listed switches are saved, so a removed device drops off the list.
  const submit = (event) => {
    event.preventDefault();
    onSave(switches.filter((item) => picked.has(item.id)).map((item) => item.id));
  };

  let body;
  if (switches.length) {
    body = (
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <p className="text-sm text-base-content/60">{t("lights.help")}</p>
        {groupSwitchesByRoom(switches).map((room) => (
          <fieldset key={room.id} className="flex flex-col">
            <legend className="mb-1 font-semibold text-base-content">
              {room.name ?? t("No room")}
            </legend>
            {room.switches.map((item) => (
              <label key={item.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary"
                  checked={picked.has(item.id)}
                  onChange={() => toggle(item.id)}
                />
                <span className="min-w-0 break-words text-sm text-base-content">
                  {switchTitle(item, t)}
                  {!item.online && (
                    <span className="text-base-content/60"> ({t("Offline")})</span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        ))}
        <button type="submit" className="btn btn-primary">
          {t("Save")}
        </button>
      </form>
    );
  } else if (status === "failed") {
    body = (
      <Alert
        type="error"
        message={t("lights.loadFailed")}
        action={
          <button
            type="button"
            className="btn btn-sm btn-error"
            onClick={() => dispatch(loadAqaraSwitches())}
          >
            {t("Retry")}
          </button>
        }
      />
    );
  } else if (status === "succeeded") {
    body = (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <p className="text-sm text-base-content/60">{t("lights.none")}</p>
        <Link to="/smart-home" className="btn btn-sm btn-soft btn-primary">
          {t("lights.openSmartHome")}
        </Link>
      </div>
    );
  } else {
    body = (
      <div
        className="skeleton skeleton-animated h-32 w-full rounded-2xl"
        role="status"
        aria-label={t("Loading")}
      />
    );
  }

  return (
    <FormDialog title={t("lights.title")} onClose={onClose}>
      {body}
    </FormDialog>
  );
}
