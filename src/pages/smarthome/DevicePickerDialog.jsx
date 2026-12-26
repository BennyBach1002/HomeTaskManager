import { useState } from "react";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { useTranslation } from "../../i18n.js";

// Checklist of devices that are in no room. With askName it also names a new room.
export function DevicePickerDialog({
  title,
  submitLabel,
  devices,
  askName = false,
  onSubmit,
  onClose,
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState([]);
  // Someone else may have taken a picked device while the dialog was open.
  const deviceIds = devices
    .map((device) => device.id)
    .filter((id) => picked.includes(id));
  const ready = askName ? name.trim() !== "" : deviceIds.length > 0;

  const toggle = (id) =>
    setPicked((current) =>
      current.includes(id)
        ? current.filter((entry) => entry !== id)
        : [...current, id],
    );

  const submit = (event) => {
    event.preventDefault();
    onSubmit({ name: name.trim(), deviceIds });
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {askName && (
          <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
            <span>{t("iot2.roomName")}</span>
            <input
              className="input input-bordered w-full"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              required
            />
          </label>
        )}
        <fieldset className="flex flex-col">
          <legend className="mb-1 text-sm font-medium text-base-content">
            {t("iot2.devices")}
          </legend>
          {devices.length === 0 && (
            <p className="text-sm text-base-content/60">{t("iot2.noneLeft")}</p>
          )}
          {devices.map((device) => (
            <label key={device.id} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="checkbox checkbox-primary"
                checked={picked.includes(device.id)}
                onChange={() => toggle(device.id)}
              />
              <span className="min-w-0 break-words text-sm text-base-content">
                {device.name}{" "}
                <span className="text-base-content/60">({device.brand})</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-text" onClick={onClose}>
            {t("Cancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!ready}>
            {submitLabel}
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
