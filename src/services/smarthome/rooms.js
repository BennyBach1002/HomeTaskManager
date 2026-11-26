export const NO_ROOM_ID = "no-room";

// "Channel name - switch": the channel's name from the Aqara app, then the device it
// belongs to. Without a name, a device with several channels falls back to "Channel N".
export function switchTitle(item, t) {
  const channelName =
    item.label ||
    (item.channels > 1 ? t("Channel {{n}}", { n: item.channel }) : null);
  return channelName ? `${channelName} - ${item.name}` : item.name;
}

// Groups switches by the room set in the Aqara app, in the order Aqara lists
// them. Switches with no room go in a last group whose name is null.
export function groupSwitchesByRoom(switches) {
  const byRoom = new Map();
  const withoutRoom = [];
  for (const item of switches) {
    if (!item.room) {
      withoutRoom.push(item);
      continue;
    }
    if (!byRoom.has(item.room)) byRoom.set(item.room, []);
    byRoom.get(item.room).push(item);
  }
  const groups = [...byRoom].map(([name, items]) => ({
    id: `room:${name}`,
    name,
    switches: items,
  }));
  if (withoutRoom.length) {
    groups.push({ id: NO_ROOM_ID, name: null, switches: withoutRoom });
  }
  return groups;
}

// Avatar backgrounds, picked by the room's position in the list.
export const ROOM_GRADIENTS = [
  "linear-gradient(135deg, #8ecae6, #219ebc)",
  "linear-gradient(135deg, #d8c4ff, #a78bfa)",
  "linear-gradient(135deg, #ffd6a5, #fb8500)",
  "linear-gradient(135deg, #b7e4c7, #52b788)",
  "linear-gradient(135deg, #ffe7c8, #ffb974)",
];
