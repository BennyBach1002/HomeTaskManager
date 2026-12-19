import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n.js";
import { AppLayout } from "../../components/AppLayout";
import { TablerIcon } from "../../components/TablerIcon";
import { SwitchCard } from "./SwitchCard.jsx";
import {
  ROOM_GRADIENTS,
  groupSwitchesByRoom,
} from "../../services/smarthome/rooms";
import { loadAqaraSwitches, toggleAqaraSwitch } from "../../store/aqaraSlice";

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

export function SmartHomePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const dispatch = useDispatch();
  const aqara = useSelector((state) => state.aqara);
  // Rooms the user opened or closed. Until then the first room is open.
  const [toggledRooms, setToggledRooms] = useState({});
  const loading =
    aqara.status === "idle" ||
    (aqara.status === "loading" && aqara.switches.length === 0);
  const failed = aqara.status === "failed" && aqara.switches.length === 0;
  const refreshing = aqara.status === "loading";

  // Opening the page shows what App loaded. Only the buttons fetch again.
  const reload = () => dispatch(loadAqaraSwitches());
  const totalOn = aqara.switches.filter(
    (item) => item.on === true && item.online,
  ).length;

  const rooms = groupSwitchesByRoom(aqara.switches);
  const isRoomOpen = (id, index) => toggledRooms[id] ?? index === 0;
  const toggleRoom = (id, index) =>
    setToggledRooms((current) => ({
      ...current,
      [id]: !(current[id] ?? index === 0),
    }));

  const handleAqaraToggle = (item) =>
    dispatch(
      toggleAqaraSwitch({
        id: item.id,
        did: item.did,
        endpointId: item.endpointId,
        on: !item.on,
      }),
    );

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-text btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-base-content">
            {t("Smart home")}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {t("Control your household devices")}
          </p>
        </div>
      </div>
      <Link
        to="/cctv"
        className="btn btn-circle btn-text btn-sm"
        aria-label={t("cctv.title")}
      >
        <TablerIcon icon="device-cctv" className="size-5" />
      </Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-3" aria-label={t("Rooms")}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-base-content">
              {t("Rooms")}
            </h2>
            <div className="flex items-center gap-2">
              {aqara.switches.length > 0 && (
                <span className="text-sm text-base-content/60">
                  {t("{{on}} of {{total}} on", {
                    on: totalOn.toLocaleString(locale),
                    total: aqara.switches.length.toLocaleString(locale),
                  })}
                </span>
              )}
              <span className="badge badge-soft badge-success">{t("Live")}</span>
              <button
                type="button"
                className="btn btn-circle btn-text btn-sm"
                aria-label={t("Refresh")}
                disabled={refreshing}
                onClick={reload}
              >
                <TablerIcon
                  icon="refresh"
                  className={`size-4 ${refreshing ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
          {loading && (
            <div
              className="skeleton skeleton-animated h-20 w-full rounded-2xl"
              role="status"
              aria-label={t("Loading")}
            />
          )}
          {failed && (
            <div className="card bg-base-100">
              <div className="card-body items-center gap-3 p-6 text-center">
                <p className="text-sm text-error" role="alert">
                  {errorMessage(t, aqara.error)}
                </p>
                {aqara.error?.message && (
                  <p className="break-words text-xs text-base-content/60">
                    {t("Details: {{message}}", { message: aqara.error.message })}
                  </p>
                )}
                <button type="button" className="btn btn-soft btn-sm" onClick={reload}>
                  {t("Retry")}
                </button>
              </div>
            </div>
          )}
          {aqara.status === "succeeded" && aqara.switches.length === 0 && (
            <div className="card bg-base-100">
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
          )}
          {!loading &&
              rooms.map((room, index) => {
                const roomOn = room.switches.filter(
                  (item) => item.on === true && item.online,
                ).length;
                const isOpen = isRoomOpen(room.id, index);
                const panelId = `room-panel-${index}`;
                return (
                  <div
                    key={room.id}
                    className="card card-hover bg-base-100"
                  >
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 p-4 text-left"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleRoom(room.id, index)}
                    >
                      <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-base-200 font-semibold text-base-content"
                        style={
                          room.name
                            ? {
                                background:
                                  ROOM_GRADIENTS[index % ROOM_GRADIENTS.length],
                              }
                            : undefined
                        }
                        aria-hidden="true"
                      >
                        {room.name ? (
                          room.name.charAt(0).toUpperCase()
                        ) : (
                          <TablerIcon icon="smart-home" className="size-5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-base-content">
                          {room.name ?? t("No room")}
                        </span>
                        <span className="block truncate text-sm text-base-content/60">
                          {t("{{on}} of {{total}} on", {
                            on: roomOn.toLocaleString(locale),
                            total: room.switches.length.toLocaleString(locale),
                          })}
                        </span>
                      </span>
                      <TablerIcon
                        icon="chevron-down"
                        className={`size-5 shrink-0 text-base-content/60 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div id={panelId} className="px-4 pb-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {room.switches.map((item) => (
                            <SwitchCard
                              key={item.id}
                              item={item}
                              pending={Boolean(aqara.pending[item.id])}
                              error={aqara.toggleErrors[item.id]}
                              onToggle={handleAqaraToggle}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
        </section>
      </div>
    </AppLayout>
  );
}
