import { useEffect, useRef, useState } from "react";

const categories = [
  ["utility", "Utility / bill"],
  ["insurance", "Insurance"],
  ["property", "Property"],
  ["warranty", "Warranty"],
  ["other", "Other"],
];

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-base-content">
      <span>{label}</span>
      {children}
    </label>
  );
}

function DocumentForm({ members = [], onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: "",
    category: "utility",
    provider: "",
    referenceNumber: "",
    amount: "",
    currency: "",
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
  const urlsRef = useRef([]);

  useEffect(
    () => () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url)),
    [],
  );

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleImageSelection(event) {
    const files = Array.from(event.target.files || []);
    if (files.some((file) => !file.type.startsWith("image/"))) {
      setSubmitError("Only image attachments are supported.");
      event.target.value = "";
      return;
    }

    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = files.map((file) => URL.createObjectURL(file));
    setPicked(
      files.map((file, index) => ({ file, url: urlsRef.current[index] })),
    );
    setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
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
          ? "Upload denied. Check that your account has the admin role in Firestore."
          : "Could not save the document. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Document name">
          <input
            className="input input-bordered w-full"
            name="title"
            type="text"
            value={form.title}
            onChange={updateField}
            maxLength={120}
            placeholder="e.g. Electricity bill"
            required
          />
        </Field>

        <Field label="Category">
          <select
            className="select select-bordered w-full"
            name="category"
            value={form.category}
            onChange={updateField}
          >
            {categories.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Provider">
          <input
            className="input input-bordered w-full"
            name="provider"
            type="text"
            value={form.provider}
            onChange={updateField}
            maxLength={120}
            placeholder="Utility company, insurer, vendor..."
          />
        </Field>

        <Field label="Account, policy or reference number">
          <input
            className="input input-bordered w-full"
            name="referenceNumber"
            type="text"
            value={form.referenceNumber}
            onChange={updateField}
            maxLength={120}
          />
        </Field>

        <Field label="Amount">
          <input
            className="input input-bordered w-full"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={updateField}
          />
        </Field>

        <Field label="Currency">
          <input
            className="input input-bordered w-full"
            name="currency"
            type="text"
            value={form.currency}
            onChange={updateField}
            maxLength={8}
            placeholder="e.g. USD"
          />
        </Field>

        <Field label="Billing period starts">
          <input
            className="input input-bordered w-full"
            name="billingPeriodStart"
            type="date"
            value={form.billingPeriodStart}
            onChange={updateField}
          />
        </Field>

        <Field label="Billing period ends">
          <input
            className="input input-bordered w-full"
            name="billingPeriodEnd"
            type="date"
            value={form.billingPeriodEnd}
            onChange={updateField}
          />
        </Field>

        <Field label="Payment due date">
          <input
            className="input input-bordered w-full"
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={updateField}
          />
        </Field>

        <Field label="Renewal date">
          <input
            className="input input-bordered w-full"
            name="renewalDate"
            type="date"
            value={form.renewalDate}
            onChange={updateField}
          />
        </Field>

        <Field label="Responsible household member">
          <select
            className="select select-bordered w-full"
            name="responsibleMemberId"
            value={form.responsibleMemberId}
            onChange={updateField}
          >
            <option value="">Not assigned</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.displayName || member.id}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Notes">
        <textarea
          className="textarea textarea-bordered w-full"
          name="description"
          value={form.description}
          onChange={updateField}
          maxLength={2000}
          rows={3}
        />
      </Field>

      <Field label="Images">
        <input
          className="file-input file-input-bordered w-full"
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageSelection}
        />
      </Field>
      {picked.length > 0 && (
        <div
          className="flex flex-wrap gap-2"
          aria-label="Selected images"
        >
          {picked.map(({ url }, index) => (
            <img
              key={url}
              className="size-16 rounded-lg object-cover"
              src={url}
              alt={`Selected image ${index + 1}`}
            />
          ))}
        </div>
      )}

      {submitError && (
        <p className="alert alert-soft alert-error text-sm" role="alert">
          {submitError}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          className="btn btn-outline"
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Add document"}
        </button>
      </div>
    </form>
  );
}

export default DocumentForm;
