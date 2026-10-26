import { getLocale, useTranslation } from "../../i18n.js";
import { useEffect, useRef, useState } from "react";
// --- HEIC CONVERSION IMPORT ---
import heic2any from "heic2any";
// ------------------------------
import { BILLING_CYCLES } from "../../services/finance/bills.js";

const categories = [
  ["utility", "Utility / bill"],
  ["insurance", "Insurance"],
  ["property", "Property"],
  ["warranty", "Warranty"],
  ["other", "Other"],
];

const TOTAL_STEPS = 4;
const stepIndexes = Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1);

function Field({ label, htmlFor, children }) {
  return (
    <div>
      <label className="label-text mb-1 block" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Stepper({ current, t }) {
  return (
    <ol
      className="flex w-full flex-row items-center gap-2"
      aria-label={t("Document form steps")}
    >
      {stepIndexes.map((index) => {
        const isActive = current === index;
        const isCompleted = current > index;
        const isLast = index === TOTAL_STEPS;

        return (
          <li
            key={index}
            className={`flex items-center gap-2 ${isLast ? "" : "flex-1"}`}
            aria-current={isActive ? "step" : undefined}
            aria-label={t("Step {{current}} of {{total}}", {
              current: index,
              total: TOTAL_STEPS,
            })}
          >
            <span
              className={`flex size-7.5 shrink-0 items-center justify-center rounded-full text-sm font-medium shadow-base-300/20 ${
                isActive
                  ? "text-bg-primary shadow-sm"
                  : isCompleted
                    ? "text-bg-success"
                    : "text-bg-soft-neutral"
              }`}
            >
              {isCompleted ? (
                <span className="icon-[tabler--check] size-4 shrink-0"></span>
              ) : (
                index
              )}
            </span>
            {!isLast && (
              <div
                className={`h-px min-w-3 flex-1 ${
                  isCompleted ? "bg-success" : "bg-base-content/20"
                }`}
                aria-hidden="true"
              ></div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function DocumentForm({ members = [], onSubmit, onCancel }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    title: "",
    category: "utility",
    provider: "",
    referenceNumber: "",
    amount: "",
    billingCycle: "monthly",
    billingPeriodStart: "",
    billingPeriodEnd: "",
    dueDate: "",
    renewalDate: "",
    description: "",
    responsibleMemberId: "",
  });
  const [picked, setPicked] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [step, setStep] = useState(1);
  const urlsRef = useRef([]);
  const titleRef = useRef(null);

  useEffect(
    () => () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url)),
    [],
  );

  function updateField(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
      // Bills repeat monthly by default; other records are one-off.
      ...(name === "category" && {
        billingCycle: value === "utility" ? "monthly" : "one-time",
      }),
    }));
  }

  async function handleImageSelection(event) {
    const rawFiles = Array.from(event.target.files || []);
    event.target.value = "";
    if (rawFiles.length === 0) return;

    setSubmitError("");
    setSubmitting(true);

    try {
      const processedFiles = [];

      for (const file of rawFiles) {
        // Basic type/extension check for images (including HEIC/HEIF)
        const isHeic =
          file.type === "image/heic" ||
          file.type === "image/heif" ||
          file.name.toLowerCase().endsWith(".heic") ||
          file.name.toLowerCase().endsWith(".heif");

        const isStandardImage = file.type.startsWith("image/");

        if (!isStandardImage && !isHeic) {
          setSubmitError(t("Only image attachments are supported."));
          setSubmitting(false);
          return;
        }

        if (isHeic) {
          try {
            const convertedBlob = await heic2any({
              blob: file,
              toType: "image/jpeg",
              quality: 0.8,
            });

            const singleBlob = Array.isArray(convertedBlob)
              ? convertedBlob[0]
              : convertedBlob;

            const convertedFile = new File(
              [singleBlob],
              file.name.replace(/\.(heic|heif)$/i, ".jpg"),
              { type: "image/jpeg" },
            );
            processedFiles.push(convertedFile);
          } catch (heicErr) {
            console.error("HEIC conversion failed:", heicErr);
            // Fallback to original file if conversion fails
            processedFiles.push(file);
          }
        } else {
          processedFiles.push(file);
        }
      }

      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = processedFiles.map((file) => URL.createObjectURL(file));
      setPicked(
        processedFiles.map((file, index) => ({
          file,
          url: urlsRef.current[index],
        })),
      );
    } catch (err) {
      console.error("Image processing error:", err);
      setSubmitError(t("Could not process selected images. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  function goNext() {
    // Only step 1 has a required field (the document name).
    if (step === 1 && !titleRef.current?.reportValidity()) return;
    setSubmitError("");
    setStep((current) => Math.min(current + 1, TOTAL_STEPS));
  }

  function goBack() {
    setSubmitError("");
    setStep((current) => Math.max(current - 1, 1));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    // Pressing Enter before the last step should advance, not submit.
    if (step !== TOTAL_STEPS) {
      goNext();
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        images: picked.map(({ file }) => file),
      });
    } catch (error) {
      console.error("Could not save document:", error);
      setSubmitError(
        error?.code === "storage/unauthorized"
          ? t(
              "Upload denied. Check that your account has the admin role in Firestore.",
            )
          : t("Could not save the document. Please try again."),
      );
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <Stepper current={step} t={t} />
      <span className="sr-only" aria-live="polite">
        {t("Step {{current}} of {{total}}", {
          current: step,
          total: TOTAL_STEPS,
        })}
      </span>

      {/* Fixed minimum height keeps the form the same size on every step.
          Tune these two values if you change the fields. */}
      <div className="min-h-96 sm:min-h-72">
        {step === 1 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Field label={t("Document name")} htmlFor="doc-title">
              <input
                id="doc-title"
                className="input"
                ref={titleRef}
                name="title"
                type="text"
                value={form.title}
                onChange={updateField}
                maxLength={120}
                placeholder={t("e.g. Electricity bill")}
                required
              />
            </Field>

            <Field label={t("Category")} htmlFor="doc-category">
              <select
                id="doc-category"
                className="select"
                name="category"
                value={form.category}
                onChange={updateField}
              >
                {categories.map(([value, label]) => (
                  <option key={value} value={value}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t("Provider")} htmlFor="doc-provider">
              <input
                id="doc-provider"
                className="input"
                name="provider"
                type="text"
                value={form.provider}
                onChange={updateField}
                maxLength={120}
                placeholder={t("Utility company, insurer, vendor...")}
              />
            </Field>

            <Field
              label={t("Account, policy or reference number")}
              htmlFor="doc-reference"
            >
              <input
                id="doc-reference"
                className="input"
                name="referenceNumber"
                type="text"
                value={form.referenceNumber}
                onChange={updateField}
                maxLength={120}
              />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Field label={t("Amount (VND)")} htmlFor="doc-amount">
              <input
                id="doc-amount"
                className="input"
                name="amount"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={form.amount}
                onChange={updateField}
              />
            </Field>

            <Field label={t("Billing cycle")} htmlFor="doc-cycle">
              <select
                id="doc-cycle"
                className="select"
                name="billingCycle"
                value={form.billingCycle}
                onChange={updateField}
              >
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle.value} value={cycle.value}>
                    {t(cycle.label)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t("Next payment due")} htmlFor="doc-due">
              <input
                id="doc-due"
                className="input"
                name="dueDate"
                type="date"
                value={form.dueDate}
                onChange={updateField}
              />
            </Field>

            <Field label={t("Renewal date")} htmlFor="doc-renewal">
              <input
                id="doc-renewal"
                className="input"
                name="renewalDate"
                type="date"
                value={form.renewalDate}
                onChange={updateField}
              />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Field
              label={t("Billing period starts")}
              htmlFor="doc-period-start"
            >
              <input
                id="doc-period-start"
                className="input"
                name="billingPeriodStart"
                type="date"
                value={form.billingPeriodStart}
                onChange={updateField}
              />
            </Field>

            <Field label={t("Billing period ends")} htmlFor="doc-period-end">
              <input
                id="doc-period-end"
                className="input"
                name="billingPeriodEnd"
                type="date"
                value={form.billingPeriodEnd}
                onChange={updateField}
              />
            </Field>

            <Field
              label={t("Responsible household member")}
              htmlFor="doc-responsible"
            >
              <select
                id="doc-responsible"
                className="select"
                name="responsibleMemberId"
                value={form.responsibleMemberId}
                onChange={updateField}
              >
                <option value="">{t("Not assigned")}</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.displayName || member.id}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <Field label={t("Notes")} htmlFor="doc-notes">
              <textarea
                id="doc-notes"
                className="textarea resize-none"
                name="description"
                value={form.description}
                onChange={updateField}
                maxLength={2000}
                rows={3}
              />
            </Field>

            <Field label={t("Images")} htmlFor="doc-images">
              <input
                id="doc-images"
                className="input"
                type="file"
                // Updated accept attribute to include HEIC/HEIF files
                accept="image/*,.heic,.heif"
                multiple
                onChange={handleImageSelection}
              />
            </Field>

            {picked.length > 0 && (
              <div
                className="flex gap-2 overflow-x-auto"
                aria-label={t("Selected images")}
              >
                {picked.map(({ url }, index) => (
                  <img
                    key={url}
                    className="size-16 shrink-0 rounded-lg object-cover"
                    src={url}
                    alt={t("Selected image {{number}}", {
                      number: (index + 1).toLocaleString(getLocale()),
                    })}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {submitError && (
        <p className="alert alert-soft alert-error text-sm" role="alert">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          className="btn btn-outline"
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          {t("Cancel")}
        </button>

        <div className="flex items-center gap-2">
          {step > 1 && (
            <button
              key="back"
              className="btn btn-primary btn-outline"
              type="button"
              onClick={goBack}
              disabled={submitting}
            >
              <span className="icon-[tabler--chevron-left] size-5 rtl:rotate-180"></span>
              <span className="max-sm:hidden">{t("Previous")}</span>
            </button>
          )}

          {step < TOTAL_STEPS ? (
            <button
              key="next"
              className="btn btn-primary"
              type="button"
              onClick={goNext}
              disabled={submitting}
            >
              <span className="max-sm:hidden">{t("Next")}</span>
              <span className="icon-[tabler--chevron-right] size-5 rtl:rotate-180"></span>
            </button>
          ) : (
            <button
              key="submit"
              className="btn btn-primary"
              type="submit"
              disabled={submitting}
            >
              {submitting ? t("Saving...") : t("Add document")}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export default DocumentForm;
