import { switchTitle } from "./rooms";

// One list for every brand: { id, brand, kind, name, item, roomId }. An Aqara
// device is one switch channel. A device is in at most one room, because the
// layout maps each device id to one room id. A deleted room counts as no room.
export function listDevices({ switches, acs, layout }, t) {
  const devices = [
    ...switches.map((item) => ({
      id: `aqara:${item.id}`,
      brand: "Aqara",
      kind: "switch",
      name: switchTitle(item, t),
      item,
    })),
    ...acs.map((item) => ({
      id: `tuya:${item.id}`,
      brand: "Tuya",
      kind: "ac",
      name: item.name,
      item,
    })),
  ];
  return devices.map((device) => {
    const roomId = layout?.assignments[device.id];
    return { ...device, roomId: layout?.rooms[roomId] ? roomId : null };
  });
}
