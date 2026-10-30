import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n.js";
import AppLayout from "../../components/AppLayout";
import SkeletonScreen from "../../components/SkeletonScreen";
import TablerIcon from "../../components/TablerIcon";
import { AqaraSwitches } from "./AqaraSwitches.jsx";
import {
  AC_TEMPERATURE,
  FAN_SPEEDS,
  SMART_ROOMS,
  SMART_SCENES,
  countDevicesOn,
  getDeviceType,
  getRoom,
} from "../../services/smarthome/devices";
import {
  runScene,
  toggleDevice,
  updateDevice,
} from "../../store/smartHomeSlice";

function DeviceControls({ device, onChange }) {
  const { t } = useTranslation();
  const locale = getLocale();

  if (device.type === "light") {
    return (
      <label className="flex flex-col gap-1 text-sm text-base-content/70">
        <span className="flex justify-between">
          <span>{t("Brightness")}</span>
          <span>{device.brightness.toLocaleString(locale)}%</span>
        </span>
        <input
          type="range"
          className="range range-primary range-sm"
          min="1"
          max="100"
          value={device.brightness}
          aria-label={t("{{name}} brightness", { name: t(device.name) })}
          onChange={(event) =>
            onChange({ brightness: Number(event.target.value) })
          }
        />
      </label>
    );
  }

  if (device.type === "ac") {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-base-content/70">
          {t("Temperature")}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-circle btn-soft btn-sm"
            aria-label={t("Lower temperature")}
            disabled={device.temperature <= AC_TEMPERATURE.min}
            onClick={() => onChange({ temperature: device.temperature - 1 })}
          >
            <TablerIcon icon="minus" className="size-4" />
          </button>
          <span className="w-14 text-center text-lg font-semibold text-base-content">
            {device.temperature.toLocaleString(locale)}°C
          </span>
          <button
            type="button"
            className="btn btn-circle btn-soft btn-sm"
            aria-label={t("Raise temperature")}
            disabled={device.temperature >= AC_TEMPERATURE.max}
            onClick={() => onChange({ temperature: device.temperature + 1 })}
          >
            <TablerIcon icon="plus" className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  if (device.type === "fan") {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-base-content/70">{t("Speed")}</span>
        <div className="join" role="group" aria-label={t("Fan speed")}>
          {FAN_SPEEDS.map((speed) => (
            <button
              key={speed}
              type="button"
              className={`btn join-item btn-sm ${
                device.speed === speed ? "btn-primary" : "btn-soft"
              }`}
              aria-pressed={device.speed === speed}
              onClick={() => onChange({ speed })}
            >
              {speed.toLocaleString(locale)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (device.watts) {
    return (
      <p className="text-sm text-base-content/70">
        {t("Using about {{watts}} W", {
          watts: device.watts.toLocaleString(locale),
        })}
      </p>
    );
  }

  return null;
}

function DeviceCard({ device, onToggle, onChange }) {
  const { t } = useTranslation();
  const type = getDeviceType(device.type);
  const room = getRoom(device.room);
  const icon = !device.on && type.offIcon ? type.offIcon : type.icon;
  const isActive = device.on && !device.offline;

  return (
    <article
      className={`card border bg-base-100 shadow-sm ${
        isActive ? "border-primary/30" : "border-base-content/10"
      }`}
    >
      <div className="card-body gap-3 p-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
              isActive
                ? "bg-primary/15 text-primary"
                : "bg-base-200 text-base-content/50"
            }`}
          >
            <TablerIcon icon={icon} className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-base-content">
              {t(device.name)}
            </h3>
            <p className="truncate text-sm text-base-content/60">
              {t(room.label)} ·{" "}
              {device.offline
                ? t("Offline")
                : t(device.on ? type.onLabel : type.offLabel)}
            </p>
          </div>
          <input
            type="checkbox"
            className="switch switch-primary"
            checked={device.on}
            disabled={device.offline}
            aria-label={t("Turn {{name}} on or off", { name: t(device.name) })}
            onChange={() => onToggle(device.id)}
          />
        </div>

        {device.offline ? (
          <p className="flex items-center gap-2 text-sm text-warning">
            <TablerIcon icon="wifi-off" className="size-4" />
            {t("Can't reach this device. Check its Wi-Fi and power.")}
          </p>
        ) : (
          device.on && (
            <DeviceControls
              device={device}
              onChange={(changes) => onChange(device.id, changes)}
            />
          )
        )}
      </div>
    </article>
  );
}

export function SmartHomePage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const dispatch = useDispatch();
  const devices = useSelector((state) => state.smartHome.devices);
  const activeScene = useSelector((state) => state.smartHome.activeScene);
  const [loading, setLoading] = useState(true);
  const [roomFilter, setRoomFilter] = useState("all");

  // Mock data loads instantly; the short delay matches the other demo pages.
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, []);

  const rooms = SMART_ROOMS.filter((room) =>
    devices.some((device) => device.room === room.id),
  );
  const visibleDevices =
    roomFilter === "all"
      ? devices
      : devices.filter((device) => device.room === roomFilter);
  const onCount = countDevicesOn(devices);
  const lightsOn = devices.filter(
    (device) => device.type === "light" && device.on && !device.offline,
  ).length;
  const climateOn = devices.filter(
    (device) => device.type === "ac" && device.on && !device.offline,
  ).length;
  const doorsUnlocked = devices.filter(
    (device) => device.type === "lock" && !device.on,
  ).length;

  const handleToggle = (id) => dispatch(toggleDevice(id));
  const handleChange = (id, changes) => dispatch(updateDevice({ id, changes }));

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
      <span className="badge badge-soft badge-warning">{t("Demo")}</span>
    </div>
  );

  if (loading) {
    return (
      <AppLayout header={header}>
        <SkeletonScreen />
      </AppLayout>
    );
  }

  if (devices.length === 0) {
    return (
      <AppLayout header={header}>
        <section className="card bg-base-100 shadow-sm">
          <div className="card-body items-center gap-3 p-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <TablerIcon icon="plug" className="size-6" />
            </span>
            <h2 className="card-title text-base">{t("No devices yet")}</h2>
            <p className="text-sm text-base-content/60">
              {t(
                "Smart lights, air conditioners, locks and cameras will show up here once they are connected.",
              )}
            </p>
          </div>
        </section>
      </AppLayout>
    );
  }

  return (
    <AppLayout header={header}>
      <div className="flex flex-col gap-4 pb-4">
        <AqaraSwitches />

        <div className="alert alert-soft alert-info text-sm" role="status">
          <TablerIcon icon="alert-circle" className="size-5" />
          <span>
            {t(
              "This is a preview with sample devices. Changes are not sent to real devices yet.",
            )}
          </span>
        </div>

        <section className="card bg-base-100 shadow-sm">
          <div className="card-body gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <TablerIcon icon="smart-home" className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-3xl font-bold text-base-content">
                  {onCount.toLocaleString(locale)}
                  <span className="text-base font-medium text-base-content/60">
                    {" "}
                    / {devices.length.toLocaleString(locale)}
                  </span>
                </div>
                <p className="text-sm text-base-content/60">
                  {t("Devices on")}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-base-200/60 p-2">
                <div className="font-semibold text-base-content">
                  {lightsOn.toLocaleString(locale)}
                </div>
                <div className="text-xs text-base-content/60">
                  {t("Lights on")}
                </div>
              </div>
              <div className="rounded-xl bg-base-200/60 p-2">
                <div className="font-semibold text-base-content">
                  {climateOn.toLocaleString(locale)}
                </div>
                <div className="text-xs text-base-content/60">
                  {t("AC running")}
                </div>
              </div>
              <div className="rounded-xl bg-base-200/60 p-2">
                <div
                  className={`font-semibold ${
                    doorsUnlocked ? "text-warning" : "text-success"
                  }`}
                >
                  {doorsUnlocked ? t("Unlocked") : t("Locked")}
                </div>
                <div className="text-xs text-base-content/60">
                  {t("Front door")}
                </div>
              </div>
            </div>
          </div>
        </section>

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
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-base-content">
              {t("Devices")}
            </h2>
            <span className="text-sm text-base-content/60">
              {visibleDevices.length === 1
                ? t("1 device")
                : t("{{count}} devices", {
                    count: visibleDevices.length.toLocaleString(locale),
                  })}
            </span>
          </div>
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="group"
            aria-label={t("Filter by room")}
          >
            <button
              type="button"
              className={`btn btn-sm shrink-0 ${
                roomFilter === "all" ? "btn-primary" : "btn-soft"
              }`}
              aria-pressed={roomFilter === "all"}
              onClick={() => setRoomFilter("all")}
            >
              {t("All rooms")}
            </button>
            {rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className={`btn btn-sm shrink-0 ${
                  roomFilter === room.id ? "btn-primary" : "btn-soft"
                }`}
                aria-pressed={roomFilter === room.id}
                onClick={() => setRoomFilter(room.id)}
              >
                <TablerIcon icon={room.icon} className="size-4" />
                {t(room.label)}
              </button>
            ))}
          </div>

          {visibleDevices.length === 0 ? (
            <div className="card bg-base-100 shadow-sm">
              <div className="card-body items-center gap-3 p-6 text-center">
                <p className="text-sm text-base-content/60">
                  {t("There are no devices in this room yet.")}
                </p>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setRoomFilter("all")}
                >
                  {t("Show all rooms")}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleDevices.map((device) => (
                <DeviceCard
                  key={device.id}
                  device={device}
                  onToggle={handleToggle}
                  onChange={handleChange}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
