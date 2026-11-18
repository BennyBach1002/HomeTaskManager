// Rooms, device types and scenes for the Smart home page (mock data for now).

// One room per family member. powerWatts is a placeholder until real power data exists.
// (memberId (memberId matches familyMembers in dummyData.js).
export const SMART_ROOMS = [
  { id: "living", powerWatts: 180, label: "Bang's room", memberId: "bang", icon: "sofa" },
  { id: "kitchen", powerWatts: 450, label: "Mai's room", memberId: "mai", icon: "tools-kitchen-2" },
  { id: "bedroom", powerWatts: 320, label: "Phong's room", memberId: "phong", icon: "bed" },
  { id: "bathroom", powerWatts: 90, label: "Nicky's room", memberId: "nicky", icon: "bath" },
  { id: "outdoor", powerWatts: 60, label: "Hien's room", memberId: "hien", icon: "trees" },
];

export const DEVICE_TYPES = {
  light: { icon: "bulb", offIcon: "bulb-off", onLabel: "On", offLabel: "Off" },
  ac: { icon: "air-conditioning", onLabel: "Cooling", offLabel: "Off" },
  fan: { icon: "propeller", onLabel: "On", offLabel: "Off" },
  tv: { icon: "device-tv", onLabel: "On", offLabel: "Off" },
  plug: { icon: "plug", onLabel: "On", offLabel: "Off" },
  heater: { icon: "flame", onLabel: "Heating", offLabel: "Off" },
  lock: { icon: "lock", offIcon: "lock-open", onLabel: "Locked", offLabel: "Unlocked" },
  camera: { icon: "device-cctv", onLabel: "Recording", offLabel: "Paused" },
};

export const AC_TEMPERATURE = { min: 16, max: 30 };
export const FAN_SPEEDS = [1, 2, 3];

export const getRoom = (roomId) =>
  SMART_ROOMS.find((room) => room.id === roomId) ?? SMART_ROOMS[0];

export const getDeviceType = (type) => DEVICE_TYPES[type] ?? DEVICE_TYPES.plug;

const LIGHTS = new Set(["light"]);
const COMFORT = new Set(["ac", "fan", "tv", "heater"]);

// Each scene returns the changes for one device, or null to leave it alone.
export const SMART_SCENES = [
  {
    id: "home",
    label: "I'm home",
    icon: "home-check",
    changes: (device) => {
      if (device.id === "living-light") return { on: true, brightness: 80 };
      if (device.id === "living-ac") return { on: true, temperature: 25 };
      return null;
    },
  },
  {
    id: "away",
    label: "Away",
    icon: "door-exit",
    changes: (device) => {
      if (LIGHTS.has(device.type) || COMFORT.has(device.type)) return { on: false };
      if (device.type === "lock" || device.type === "camera") return { on: true };
      return null;
    },
  },
  {
    id: "night",
    label: "Good night",
    icon: "moon-stars",
    changes: (device) => {
      if (device.id === "bedroom-lamp") return { on: true, brightness: 20 };
      if (device.id === "bedroom-ac") return { on: true, temperature: 26 };
      if (LIGHTS.has(device.type) || device.type === "tv") return { on: false };
      if (device.type === "lock" || device.type === "camera") return { on: true };
      return null;
    },
  },
  {
    id: "lights-off",
    label: "All lights off",
    icon: "bulb-off",
    changes: (device) => (LIGHTS.has(device.type) ? { on: false } : null),
  },
];

// Offline devices ignore every change.
export function applyScene(devices, sceneId) {
  const scene = SMART_SCENES.find((item) => item.id === sceneId);
  if (!scene) return devices;
  return devices.map((device) => {
    const changes = device.offline ? null : scene.changes(device);
    return changes ? { ...device, ...changes } : device;
  });
}

// Devices that are on (for locks: locked). Offline devices never count.
export const countDevicesOn = (devices) =>
  devices.filter((device) => !device.offline && device.on).length;
