import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import { db } from "./client";
import { logError } from "./utils";

/* ---------------------------- Smart home layout ---------------------------- */
// households/{householdId}/smartHome/layout:
// { rooms: { [roomId]: { name } }, assignments: { [deviceId]: roomId } }
// Rooms hold no device list, so a device can never be in two rooms.

const layoutRef = (householdId) =>
  doc(db, "households", householdId, "smartHome", "layout");

export function observeSmartHomeLayout(householdId, onChange, onError) {
  try {
    return onSnapshot(
      layoutRef(householdId),
      (snap) => {
        const data = snap.data();
        onChange({
          rooms: data?.rooms ?? {},
          assignments: data?.assignments ?? {},
        });
      },
      (err) => {
        logError("observeSmartHomeLayout", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeSmartHomeLayout", err);
    throw err;
  }
}

async function mergeLayout(fnName, householdId, change) {
  try {
    await setDoc(layoutRef(householdId), change, { merge: true });
  } catch (err) {
    logError(fnName, err);
    throw err;
  }
}

// {} when there are no devices: merging an empty map would erase every assignment.
const assign = (deviceIds, value) =>
  deviceIds.length > 0
    ? { assignments: Object.fromEntries(deviceIds.map((id) => [id, value])) }
    : {};

export async function createRoom(householdId, { name, deviceIds }) {
  const roomId = doc(collection(db, "households")).id;
  await mergeLayout("createRoom", householdId, {
    rooms: { [roomId]: { name } },
    ...assign(deviceIds, roomId),
  });
}

export async function addDevicesToRoom(householdId, roomId, deviceIds) {
  await mergeLayout("addDevicesToRoom", householdId, assign(deviceIds, roomId));
}

export async function removeDeviceFromRoom(householdId, deviceId) {
  await mergeLayout("removeDeviceFromRoom", householdId, assign([deviceId], deleteField()));
}

// deviceIds are the devices assigned to the room. They end up in no room.
export async function deleteRoom(householdId, roomId, deviceIds) {
  await mergeLayout("deleteRoom", householdId, {
    rooms: { [roomId]: deleteField() },
    ...assign(deviceIds, deleteField()),
  });
}
