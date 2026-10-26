import { useState } from "react";
import { useTranslation } from "../../i18n.js";
import { FINANCE_CATEGORIES } from "../../services/finance/categories.js";
import { todayDateOnly } from "../../services/finance/dates.js";

// Shared form for recording a payment: manual expenses on the Finance page,
// "How much did you spend?" when a task is done, and "Mark as paid" on bills.
// coverage: "optional" (a toggle), "always" (bill with a cycle) or "none".
export function ExpenseForm({
  initialValues = {},
  showCategory = true,
  coverage = "optional",
  hint = "",
  submitLabel,
  secondaryLabel = "",
  onSecondary,
  onSubmit,
  onCancel,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    amount: initialValues.amount ?? "",
    category: initialValues.category ?? "other",
    paidAt: initialValues.paidAt ?? todayDateOnly(),
    coverageStart: initialValues.coverageStart ?? "",
    coverageEnd: initialValues.coverageEnd ?? "",
    note: initialValues.note ?? "",
  });
  const [coversPeriod, setCoversPeriod] = useState(
    coverage === "always" ||
      Boolean(initialValues.coverageStart && initialValues.coverageEnd),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function run(action) {
    setSubmitting(true);
    setSubmitError("");
    try {
      await action();
    } catch (error) {
      console.error("Could not save payment:", error);
      setSubmitError(t("Could not save this payment. Please try again."));
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (
      coversPeriod &&
      form.coverageStart &&
      form.coverageEnd &&
      form.coverageEnd < form.coverageStart
    ) {
      setSubmitError(t("The period must end after it starts."));
      return;
    }
    run(() =>
      onSubmit({
        ...form,
        coverageStart: coversPeriod ? form.coverageStart : "",
        coverageEnd: coversPeriod ? form.coverageEnd : "",
      }),
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      {hint && <p className="text-sm text-base-content/70">{hint}</p>}

      <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
        <span>{t("Amount (VND)")}</span>
        <input
          className="input w-full"
          name="amount"
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={form.amount}
          onChange={updateField}
          required
          autoFocus
        />
      </label>

      {showCategory && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
          <span>{t("Category")}</span>
          <select
            className="select w-full"
            name="category"
            value={form.category}
            onChange={updateField}
          >
            {FINANCE_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {t(category.label)}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
        <span>{t("Paid on")}</span>
        <input
          className="input w-full"
          name="paidAt"
          type="date"
          value={form.paidAt}
          onChange={updateField}
          required
        />
      </label>

      {coverage === "optional" && (
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            className="switch switch-primary"
            type="checkbox"
            checked={coversPeriod}
            onChange={(event) => setCoversPeriod(event.target.checked)}
          />
          <span>{t("Paid in advance for a period")}</span>
        </label>
      )}

      {coversPeriod && coverage !== "none" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
            <span>{t("Covers from")}</span>
            <input
              className="input w-full"
              name="coverageStart"
              type="date"
              value={form.coverageStart}
              onChange={updateField}
              required
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
            <span>{t("Covers until")}</span>
            <input
              className="input w-full"
              name="coverageEnd"
              type="date"
              value={form.coverageEnd}
              onChange={updateField}
              required
            />
          </label>
        </div>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
        <span>{t("Note")}</span>
        <input
          className="input w-full"
          name="note"
          type="text"
          value={form.note}
          onChange={updateField}
          maxLength={200}
        />
      </label>

      {submitError && (
        <p className="alert alert-soft alert-error text-sm" role="alert">
          {submitError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button
          className="btn btn-outline"
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          {t("Cancel")}
        </button>
        {secondaryLabel && (
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => run(onSecondary)}
            disabled={submitting}
          >
            {secondaryLabel}
          </button>
        )}
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? t("Saving...") : submitLabel}
        </button>
      </div>
    </form>
  );
}
