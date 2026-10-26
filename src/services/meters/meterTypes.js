// The two cloud IoT meters. A meter's readings are Firestore documents in the
// `meterReadings` collection, written by the IoT cloud gateway:
//   { householdId, meter: "electricity" | "water", date: "YYYY-MM-DD",
//     value: <usage that day, in the meter's unit>, recordedAt: <Timestamp> }

export const METER_TYPES = {
  electricity: {
    id: "electricity",
    title: "Electricity",
    unit: "kWh",
    icon: "bolt",
    digits: 1,
  },
  water: {
    id: "water",
    title: "Water",
    unit: "L",
    icon: "droplet",
    digits: 0,
  },
};

// A meter that has not reported for this long is shown as offline.
export const METER_STALE_HOURS = 36;
