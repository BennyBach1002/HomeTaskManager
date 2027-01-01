import { useId, useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog.jsx";
import { TablerIcon } from "../../components/TablerIcon";
import { getLocale, useTranslation } from "../../i18n.js";
import { DevicePickerDialog } from "./DevicePickerDialog.jsx";

// One room as one surface: its AC, then its switches as tiles. complete is false
// while some of the room's devices are missing because a brand is loading or failed.
export function RoomCard({
  name,
  devices,
  unassigned,
  loading,
  complete,
  renderDevice,
  onAdd,
  onRemove,
  onDelete,
}) {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState(null); // "add", "delete" or null
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  const close = () => setDialog(null);

  const acs = devices.filter((device) => device.kind === "ac");
  const switches = devices.filter((device) => device.kind !== "ac");
  const { roomTemp, humidity } = acs.find(({ item }) => item.online)?.item ?? {};
  const number = (value) => value.toLocaleString(getLocale());
  const readings = [
    roomTemp != null && `${number(roomTemp)}°C`,
    humidity != null && t("iot2.humidity", { value: number(humidity) }),
  ].filter(Boolean);

  const render = (device) =>
    renderDevice(
      device,
      editing && (
        <button
          type="button"
          className="btn btn-circle btn-error btn-xs"
          aria-label={t("iot2.removeDevice", { device: device.name, room: name })}
          onClick={() => onRemove(device.id)}
        >
          <TablerIcon icon="minus" className="size-4" />
        </button>
      ),
    );

  return (
    <article
      className="card gap-6 rounded-3xl bg-base-100 p-5 sm:p-6"
      aria-label={name}
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight text-base-content">
            <button
              type="button"
              className="flex max-w-full cursor-pointer items-center gap-1.5 text-start"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => {
                setOpen(!open);
                setEditing(false);
              }}
            >
              <span className="truncate">{name}</span>
              <TablerIcon
                icon="chevron-down"
                className={`size-5 shrink-0 text-base-content/40 transition-transform ${open ? "" : "-rotate-90"}`}
              />
            </button>
          </h2>
          {readings.length > 0 && (
            <p className="text-sm text-base-content/60">{readings.join(" · ")}</p>
          )}
        </div>
        {open && (
          <>
            <button
              type="button"
              className="btn btn-circle btn-sm border-transparent bg-base-content/10 text-base-content hover:border-transparent hover:bg-base-content/15"
              aria-label={t("iot2.addDevice")}
              onClick={() => setDialog("add")}
            >
              <TablerIcon icon="plus" className="size-5" />
            </button>
            <button
              type="button"
              className="btn btn-text btn-sm text-primary-readable"
              onClick={() => setEditing(!editing)}
            >
              {editing ? t("iot2.done") : t("iot2.edit")}
            </button>
          </>
        )}
      </div>
      {/* Hidden, not unmounted, so an AC command in flight keeps its error. */}
      <div id={bodyId} className="flex flex-col gap-6" hidden={!open}>
        {acs.map((device) => (
          <div key={device.id}>{render(device)}</div>
        ))}
        {switches.length > 0 && (
          <ul className="grid grid-cols-2 items-start gap-3">
            {switches.map((device) => (
              <li key={device.id} className="min-w-0">
                {render(device)}
              </li>
            ))}
          </ul>
        )}
        {loading && (
          <div
            className="skeleton skeleton-animated h-40 w-full rounded-2xl"
            role="status"
            aria-label={t("Loading")}
          />
        )}
        {!loading && !complete && (
          <p className="text-sm text-base-content/60">{t("iot2.incomplete")}</p>
        )}
        {complete && devices.length === 0 && (
          <p className="text-sm text-base-content/60">{t("iot2.roomEmpty")}</p>
        )}
        {editing && (
          <button
            type="button"
            className="btn btn-soft btn-error self-center"
            onClick={() => setDialog("delete")}
          >
            {t("iot2.deleteRoom", { room: name })}
          </button>
        )}
      </div>
      {dialog === "add" && (
        <DevicePickerDialog
          title={t("iot2.addTo", { room: name })}
          submitLabel={t("iot2.add")}
          devices={unassigned}
          onSubmit={({ deviceIds }) => {
            close();
            onAdd(deviceIds);
          }}
          onClose={close}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={t("iot2.deleteRoom", { room: name })}
          message={t("iot2.deleteRoomMessage")}
          onConfirm={() => {
            close();
            onDelete();
          }}
          onCancel={close}
        />
      )}
    </article>
  );
}
