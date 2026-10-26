import { METER_STALE_HOURS } from "./meterTypes";

const pad = (number) => String(number).padStart(2, "0");

export const toDateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const toMonthKey = (date) => toDateKey(date).slice(0, 7);

const sum = (values) => values.reduce((total, value) => total + value, 0);

// Usage per calendar month for the last `count` months, oldest first.
export function buildMonthly(readings, now = new Date(), count = 12) {
  const totals = new Map();
  readings.forEach((reading) => {
    const key = reading.date.slice(0, 7);
    totals.set(key, (totals.get(key) ?? 0) + reading.value);
  });
  return Array.from({ length: count }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    const key = toMonthKey(month);
    return { key, date: month, total: totals.get(key) ?? 0, hasData: totals.has(key) };
  });
}

// Usage per day for the last `count` days, oldest first. Days the meter
// did not report are kept with `value: null` so gaps stay visible.
export function buildDaily(readings, now = new Date(), count = 14) {
  const byDate = new Map(readings.map((reading) => [reading.date, reading.value]));
  return Array.from({ length: count }, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - index));
    const key = toDateKey(day);
    return { key, date: day, value: byDate.get(key) ?? null };
  });
}

// Numbers behind the hero card and the stat cards.
export function summarize(readings, now = new Date()) {
  const thisKey = toMonthKey(now);
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = toMonthKey(prev);

  const thisMonth = readings.filter((reading) => reading.date.startsWith(thisKey));
  const prevMonth = readings.filter((reading) => reading.date.startsWith(prevKey));

  const monthTotal = sum(thisMonth.map((reading) => reading.value));
  const dailyAvg = thisMonth.length ? monthTotal / thisMonth.length : 0;
  const prevAvg = prevMonth.length
    ? sum(prevMonth.map((reading) => reading.value)) / prevMonth.length
    : 0;
  const peak = thisMonth.reduce(
    (best, reading) => (!best || reading.value > best.value ? reading : best),
    null,
  );

  // Compare daily averages so a half-finished month is not unfairly "lower".
  const deltaPercent =
    dailyAvg > 0 && prevAvg > 0 ? Math.round(((dailyAvg - prevAvg) / prevAvg) * 100) : null;

  const latest = readings.reduce(
    (best, reading) => (!best || (reading.recordedAt ?? reading.date) > (best.recordedAt ?? best.date) ? reading : best),
    null,
  );
  const lastSeen = latest ? new Date(latest.recordedAt ?? `${latest.date}T23:59:59`) : null;
  const online = lastSeen ? now - lastSeen < METER_STALE_HOURS * 3600 * 1000 : false;

  return {
    monthTotal,
    dailyAvg,
    prevAvg,
    deltaPercent,
    peak,
    daysTracked: thisMonth.length,
    lastSeen,
    hoursSince: lastSeen ? Math.max(Math.round((now - lastSeen) / 3600000), 0) : null,
    online,
  };
}
