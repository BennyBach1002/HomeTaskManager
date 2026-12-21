import { Alert } from "../Alert";
import { getLocale, useTranslation } from "../../i18n.js";
import { useEffect, useRef, useState } from "react";
import { useServiceDown } from "../../hooks/useServiceDown";
import {
  isImageFile,
  toDisplayableImages,
} from "../../services/images/prepareForScan.js";
import { MAX_SCAN_PHOTOS, scanDocument } from "../../services/ai/scanService.js";
import {
  MAX_DOCUMENT_IMAGE_BYTES,
  MAX_DOCUMENT_IMAGES,
} from "../../services/firebase/constants.js";
import {
  defaultBillingCycle,
  EMPTY_DOCUMENT_VALUES,
  mergeDraft,
} from "../../services/documents/documentDraft.js";
import { DocumentPhotoPicker } from "./DocumentPhotoPicker.jsx";
import { BILLING_CYCLES } from "../../services/finance/bills.js";
import { DOCUMENT_CATEGORIES } from "../../services/documents/categories.js";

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

// `initialValues` and `initialPhotos` ([{ file, url }], owned by the caller) open the form
// already filled from a scan, without the scan buttons.
function DocumentForm({
  members = [],
  initialValues,
  initialPhotos = [],
  onSubmit,
  onCancel,
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(initialValues ?? EMPTY_DOCUMENT_VALUES);
  const [picked, setPicked] = useState(initialPhotos);
  // status: idle | scanning | done | not_document | unreadable | error
  const [scan, setScan] = useState({ status: "idle", error: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [step, setStep] = useState(1);
  // Scanning is only offered for a new document.
  const [scanDown] = useServiceDown(initialValues ? null : "/api/ScanDocument");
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
      ...(name === "category" && { billingCycle: defaultBillingCycle(value) }),
    }));
  }

  // Replaces the attached photos with `files`.
  function showPhotos(files) {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = files.map((file) => URL.createObjectURL(file));
    setPicked(files.map((file, index) => ({ file, url: urlsRef.current[index] })));
  }

  async function handleImageSelection(event) {
    const rawFiles = Array.from(event.target.files || []);
    event.target.value = "";
    if (rawFiles.length === 0) return;

    setSubmitError("");
    if (!rawFiles.every(isImageFile)) {
      setSubmitError(t("Only image attachments are supported."));
      return;
    }
    if (rawFiles.length > MAX_DOCUMENT_IMAGES) {
      setSubmitError(t("limit.photos", { max: MAX_DOCUMENT_IMAGES }));
      return;
    }
    setSubmitting(true);
    try {
      const files = await toDisplayableImages(rawFiles);
      if (files.some((file) => file.size >= MAX_DOCUMENT_IMAGE_BYTES)) {
        setSubmitError(t("limit.photoSize"));
        return;
      }
      showPhotos(files);
    } catch (err) {
      console.error("Image processing error:", err);
      setSubmitError(t("Could not process selected images. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  // Photos are attached only when the scan says they show a document.
  async function handleScan(rawFiles) {
    setSubmitError("");
    if (!rawFiles.every(isImageFile)) {
      setScan({ status: "error", error: t("Only image attachments are supported.") });
      return;
    }
    if (rawFiles.length > MAX_SCAN_PHOTOS) {
      setScan({ status: "error", error: t("scan.tooMany", { max: MAX_SCAN_PHOTOS }) });
      return;
    }
    setScan({ status: "scanning", error: "" });
    try {
      const files = await toDisplayableImages(rawFiles);
      const result = await scanDocument(files);
      if (result.kind === "document") {
        setForm((current) => mergeDraft(current, result.draft));
        showPhotos(files);
      }
      setScan({ status: result.kind === "document" ? "done" : result.kind, error: "" });
    } catch (err) {
      console.error("Could not scan document:", err);
      setScan({ status: "error", error: t("scan.failed", { error: err.message }) });
    }
  }

  const scanning = scan.status === "scanning";

  function goNext() {
    // The scan is still filling this step in. Also covers pressing Enter.
    if (scanning) return;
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
            {!initialValues && (
              <div className="space-y-2 sm:col-span-2">
                {scanDown && (
                  <Alert type="warning" showIcon message={t("scan.serviceDown")} />
                )}
                <DocumentPhotoPicker disabled={scanning} onFiles={handleScan} />
                {scanning && (
                  <p className="flex items-center gap-2 text-sm" role="status">
                    <span className="loading loading-spinner loading-sm" />
                    {t("scan.scanning")}
                  </p>
                )}
                {scan.status === "done" && (
                  <Alert type="success" message={t("scan.done")} />
                )}
                {scan.status === "not_document" && (
                  <Alert type="warning" showIcon message={t("scan.notDocument")} />
                )}
                {scan.status === "unreadable" && (
                  <Alert type="warning" showIcon message={t("scan.unreadable")} />
                )}
                {scan.status === "error" && (
                  <Alert type="error" showIcon message={scan.error} />
                )}
              </div>
            )}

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
                {DOCUMENT_CATEGORIES.map(([value, label]) => (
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
        <Alert type="error" message={submitError} />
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
              disabled={submitting || scanning}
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

export { DocumentForm };
