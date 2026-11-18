import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n.js";
import AppLayout from "../../components/AppLayout";
import TablerIcon from "../../components/TablerIcon";
import { familyMembers } from "../../data/dummyData.js";
import { AqaraSwitches, SwitchCard } from "./AqaraSwitches.jsx";
import { SMART_ROOMS, SMART_SCENES } from "../../services/smarthome/devices";
import { toggleAqaraSwitch } from "../../store/aqaraSlice";
import { runScene } from "../../store/smartHomeSlice";

const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function SmartHomePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const dispatch = useDispatch();
  const aqara = useSelector((state) => state.aqara);
  const activeScene = useSelector((state) => state.smartHome.activeScene);
  const [openRooms, setOpenRooms] = useState(["living"]);
  const loading =
    aqara.status === "idle" ||
    (aqara.status === "loading" && aqara.switches.length === 0);

  const toggleRoom = (id) =>
    setOpenRooms((open) =>
      open.includes(id) ? open.filter((item) => item !== id) : [...open, id],
    );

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
          className="btn btn-circle btn-ghost btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-base-content">
            {t("Smart home")}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {t("Control your household devices")}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="flex flex-col gap-4 pb-4">
        <AqaraSwitches />

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-base-content">
            {t("Scenes")}
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SMART_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                className={`btn h-auto flex-col gap-1 py-3 ${
                  activeScene === scene.id ? "btn-primary" : "btn-soft"
                }`}
                aria-pressed={activeScene === scene.id}
                onClick={() => dispatch(runScene(scene.id))}
              >
                <TablerIcon icon={scene.icon} className="size-5" />
                <span className="text-sm">{t(scene.label)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-base-content">
            {t("Rooms")}
          </h2>
          {SMART_ROOMS.map((room) => {
            const member = familyMembers.find((m) => m.id === room.memberId);
            // Aqara switches belong to the member whose name is in the switch name.
            const roomSwitches = aqara.switches.filter((item) =>
              normalize(item.name).includes(normalize(member.name)),
            );
            const total = roomSwitches.length;
            const roomOn = roomSwitches.filter(
              (item) => item.on === true && item.online,
            ).length;
            const isOpen = openRooms.includes(room.id);
            const panelId = `room-panel-${room.id}`;
            return (
              <div
                key={room.id}
                className="card border border-base-content/10 bg-base-100 shadow-sm"
              >
                <button
                  type="button"
                  className="flex w-full items-center gap-3 p-4 text-left"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleRoom(room.id)}
                >
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-full font-semibold text-base-content"
                    style={{ background: member?.gradient }}
                    aria-hidden="true"
                  >
                    {member?.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold text-base-content">
                      <TablerIcon icon={room.icon} className="size-4" />
                      <span className="truncate">{t(room.label)}</span>
                    </span>
                    <span className="block truncate text-sm text-base-content/60">
                      {loading
                        ? t("Loading")
                        : total === 0
                        ? t("No devices")
                        : t("{{on}} of {{total}} on", {
                            on: roomOn.toLocaleString(locale),
                            total: total.toLocaleString(locale),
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
                    <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-base-200/60 px-3 py-2">
                      <span className="flex items-center gap-2 text-sm text-base-content/70">
                        <TablerIcon icon="bolt" className="size-4" />
                        {t("Power usage")}
                        <span className="badge badge-soft badge-warning badge-sm">
                          {t("Demo")}
                        </span>
                      </span>
                      <span className="font-semibold text-base-content">
                        {room.powerWatts.toLocaleString(locale)} W
                      </span>
                    </div>
                    {loading ? (
                      <div
                        className="skeleton skeleton-animated h-16 w-full rounded-xl"
                        role="status"
                        aria-label={t("Loading")}
                      />
                    ) : total === 0 ? (
                      <p className="rounded-xl bg-base-200/60 p-4 text-center text-sm text-base-content/60">
                        {t("There are no devices in this room yet.")}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {roomSwitches.map((item) => (
                          <SwitchCard
                            key={item.id}
                            item={item}
                            pending={Boolean(aqara.pending[item.id])}
                            error={aqara.toggleErrors[item.id]}
                            onToggle={handleAqaraToggle}
                          />
                        ))}
                      </div>
                    )}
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
