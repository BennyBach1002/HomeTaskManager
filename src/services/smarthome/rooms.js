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
