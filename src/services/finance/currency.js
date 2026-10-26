// The household uses a single currency.
export const HOUSEHOLD_CURRENCY = "VND";

const formatters = new Map();

export function formatMoney(amount, locale) {
  if (amount == null || amount === "" || !Number.isFinite(Number(amount))) {
    return "";
  }
  if (!formatters.has(locale)) {
    formatters.set(
      locale,
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: HOUSEHOLD_CURRENCY,
        maximumFractionDigits: 0,
      }),
    );
  }
  return formatters.get(locale).format(Number(amount));
}
