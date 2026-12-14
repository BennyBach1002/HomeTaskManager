// Date-only values ("YYYY-MM-DD") are read and written in local time so they
// never shift a day across timezones.

export const parseDateOnly = (value) => {
  if (!value) return null;
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(date.getTime()) ? null : date;
};

export const toDateOnly = (date) => {
  if (!date) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const todayDateOnly = () => toDateOnly(new Date());

// The local calendar day of a date-only or ISO value, or "" when there is none.
export const toLocalDay = (value) => toDateOnly(parseDateOnly(value));

// Adds whole months, clamping to the last day of shorter months (Jan 31 + 1 → Feb 28).
export const addMonths = (date, months, day = date.getDate()) => {
  const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(day, lastDay));
  return result;
};

export const addDays = (date, days) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const monthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

// Formats a date-only or ISO value for display. An empty value gives `fallback`
// and a value that is not a date comes back unchanged.
export const formatDate = (
  value,
  locale,
  { month = "short", fallback = "" } = {},
) => {
  if (!value) return fallback;
  const date = parseDateOnly(value);
  return date
    ? date.toLocaleDateString(locale, { day: "numeric", month, year: "numeric" })
    : value;
};

// "in 3 days", "tomorrow", "yesterday" in the given locale.
export const formatRelativeDays = (days, locale) =>
  new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day");
