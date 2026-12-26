import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Alert } from "../../components/Alert";
import { AppLayout } from "../../components/AppLayout";
import { ErrorCard } from "../../components/ErrorCard.jsx";
import { TablerIcon } from "../../components/TablerIcon";
import { useTranslation } from "../../i18n.js";
import {
  addDevicesToRoom,
  createRoom,
  deleteRoom,
  removeDeviceFromRoom,
} from "../../services/firebase";
import { listDevices } from "../../services/smarthome/devices";
import { loadAqaraSwitches, toggleAqaraSwitch } from "../../store/aqaraSlice";
import { AcPanel } from "./AcPanel.jsx";
import { DevicePickerDialog } from "./DevicePickerDialog.jsx";
import { RoomCard } from "./RoomCard.jsx";
import { SwitchTile } from "./SwitchTile.jsx";
import { useSmartHomeLayout } from "./useSmartHomeLayout.js";
import { useTuyaAcs } from "./useTuyaAcs.js";

export function SmartHomePage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const householdId = useSelector((state) => state.auth.user?.householdId);
  const aqara = useSelector((state) => state.aqara);
  const tuya = useTuyaAcs();
  const { result: layoutResult, reload: reloadLayout } =
    useSmartHomeLayout(householdId);
  const [creating, setCreating] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const layout = layoutResult?.layout;
  const devices = listDevices(
    { switches: aqara.switches, acs: tuya.result?.acs ?? [], layout },
    t,
  );
  const unassigned = devices.filter((device) => !device.roomId);
  const rooms = Object.entries(layout?.rooms ?? {})
    .map(([id, { name }]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const brands = [
    {
      name: "Aqara",
      loading: aqara.status === "idle" || aqara.status === "loading",
      error: aqara.error,
      emptyText: t(
        "No Aqara switches found. Add one in the Aqara Home app, then refresh.",
      ),
      reload: () => dispatch(loadAqaraSwitches()),
    },
    {
      name: "Tuya",
      loading: !tuya.result,
      error: tuya.result?.error,
      emptyText: t(
        "No air conditioner found. Add one to the infrared remote in the Tuya Smart app, then refresh.",
      ),
      reload: tuya.reload,
    },
  ];
  const loadingDevices = brands.some((brand) => brand.loading);
  const allLoaded = brands.every((brand) => !brand.loading && !brand.error);

  // Firestore shows a write at once and takes it back if the server refuses it.
  const save = (write) => {
    setSaveFailed(false);
    write.catch(() => setSaveFailed(true));
  };

  const renderDevice = ({ kind, item }, action) =>
    kind === "ac" ? (
      <AcPanel ac={item} onChange={tuya.updateAc} action={action} />
    ) : (
      <SwitchTile
        item={item}
        pending={Boolean(aqara.pending[item.id])}
        error={aqara.toggleErrors[item.id]}
        onToggle={({ id, did, endpointId, on }) =>
          dispatch(toggleAqaraSwitch({ id, did, endpointId, on: !on }))
        }
        action={action}
      />
    );

  const renderRoom = ({ id, name }) => {
    const assigned = Object.keys(layout.assignments).filter(
      (deviceId) => layout.assignments[deviceId] === id,
    );
    const complete =
      allLoaded ||
      assigned.every((deviceId) => devices.some((device) => device.id === deviceId));
    return (
      <RoomCard
        key={id}
        name={name}
        devices={devices.filter((device) => device.roomId === id)}
        unassigned={unassigned}
        loading={loadingDevices && !complete}
        complete={complete}
        renderDevice={renderDevice}
        onAdd={(ids) => save(addDevicesToRoom(householdId, id, ids))}
        onRemove={(deviceId) => save(removeDeviceFromRoom(householdId, deviceId))}
        onDelete={() => save(deleteRoom(householdId, id, assigned))}
      />
    );
  };

  const header = (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 py-2">
      <div className="flex items-center gap-2">
        <Link
          to="/"
          className="btn btn-circle btn-text btn-sm mr-auto"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <Link
          to="/cctv"
          className="btn btn-circle btn-text btn-sm"
          aria-label={t("cctv.title")}
        >
          <TablerIcon icon="device-cctv" className="size-5" />
        </Link>
        <button
          type="button"
          className="btn btn-circle border-transparent bg-base-content/10 text-base-content hover:border-transparent hover:bg-base-content/15"
          aria-label={t("Refresh")}
          disabled={loadingDevices}
          onClick={() => brands.forEach((brand) => brand.reload())}
        >
          <TablerIcon
            icon="refresh"
            className={`size-5 ${loadingDevices ? "animate-spin" : ""}`}
          />
        </button>
        {/* With no rooms, the empty state has the only create button. */}
        {rooms.length > 0 && (
          <button
            type="button"
            className="btn btn-circle btn-primary"
            aria-label={t("iot2.createRoom")}
            onClick={() => setCreating(true)}
          >
            <TablerIcon icon="plus" className="size-5" />
          </button>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-3xl font-bold sm:text-4xl text-base-content">
          {t("Smart home")}
        </h1>
      </div>
    </div>
  );

  return (
    <AppLayout header={header}>
      <section
        className="mx-auto flex w-full max-w-5xl flex-col gap-4"
        aria-label={t("Rooms")}
      >
        {saveFailed && (
          <Alert type="error" showIcon message={t("iot2.saveFailed")} />
        )}
        {brands.map(
          (brand) =>
            brand.error && (
              <ErrorCard
                key={brand.name}
                title={t("iot2.devicesLoadFailed", { brand: brand.name })}
                message={brand.error.message}
                onRetry={brand.reload}
              />
            ),
        )}
        {!layoutResult && (
          <div
            className="skeleton skeleton-animated h-64 w-full rounded-3xl"
            role="status"
            aria-label={t("Loading")}
          />
        )}
        {layoutResult?.error && (
          <ErrorCard
            title={t("iot2.roomsLoadFailed")}
            message={layoutResult.error.message}
            onRetry={reloadLayout}
          />
        )}
        {layout && rooms.length === 0 && (
          <div className="card items-center gap-4 rounded-3xl bg-base-100 px-6 py-12 text-center">
            <TablerIcon icon="smart-home" className="size-10 text-base-content/40" />
            <p className="max-w-xs text-base-content/60">{t("iot2.noRooms")}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreating(true)}
            >
              {t("iot2.createRoom")}
            </button>
          </div>
        )}
        {rooms.length > 0 && (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {rooms.map(renderRoom)}
          </div>
        )}
        {brands.map(
          (brand) =>
            !brand.loading &&
            !brand.error &&
            !devices.some((device) => device.brand === brand.name) && (
              <p key={brand.name} className="px-2 text-xs text-base-content/60">
                {brand.emptyText}
              </p>
            ),
        )}
      </section>
      {creating && (
        <DevicePickerDialog
          askName
          title={t("iot2.createRoom")}
          submitLabel={t("iot2.createRoom")}
          devices={unassigned}
          onSubmit={(room) => {
            setCreating(false);
            save(createRoom(householdId, room));
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </AppLayout>
  );
}
