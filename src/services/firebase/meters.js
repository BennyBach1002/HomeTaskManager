import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./client";
import { logError, toISO } from "./utils";

/* ------------------------------ Meter readings ------------------------------ */
// Read-only: the cloud IoT gateway writes one reading per meter per day.

const mapReading = (snapshot) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    meter: data.meter,
    date: data.date,
    value: Number(data.value) || 0,
    recordedAt: toISO(data.recordedAt),
  };
};

export function observeMeterReadings(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "meterReadings"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snap) =>
        onChange(
          snap.docs
            .map(mapReading)
            .filter((reading) => typeof reading.date === "string")
            .sort((a, b) => a.date.localeCompare(b.date)),
        ),
      (err) => {
        logError("observeMeterReadings", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeMeterReadings", err);
    throw err;
  }
}
