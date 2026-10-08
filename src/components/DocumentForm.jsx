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
    <label className="item-form-field">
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
    <form className="item-form document-form" onSubmit={handleSubmit}>
      <div className="document-form-grid">
        <Field label="Document name">
          <input
            autoFocus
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
          <select name="category" value={form.category} onChange={updateField}>
            {categories.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Provider">
          <input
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
            name="referenceNumber"
            type="text"
            value={form.referenceNumber}
            onChange={updateField}
            maxLength={120}
          />
        </Field>

        <Field label="Amount">
          <input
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
            name="billingPeriodStart"
            type="date"
            value={form.billingPeriodStart}
            onChange={updateField}
          />
        </Field>

        <Field label="Billing period ends">
          <input
            name="billingPeriodEnd"
            type="date"
            value={form.billingPeriodEnd}
            onChange={updateField}
          />
        </Field>

        <Field label="Payment due date">
          <input
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={updateField}
          />
        </Field>

        <Field label="Renewal date">
          <input
            name="renewalDate"
            type="date"
            value={form.renewalDate}
            onChange={updateField}
          />
        </Field>

        <Field label="Responsible household member">
          <select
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
          name="description"
          value={form.description}
          onChange={updateField}
          maxLength={2000}
          rows={3}
        />
      </Field>

      <Field label="Images">
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleImageSelection}
        />
      </Field>
      {picked.length > 0 && (
        <div className="item-image-preview" aria-label="Selected images">
          {picked.map(({ url }, index) => (
            <img key={url} src={url} alt={`Selected image ${index + 1}`} />
          ))}
        </div>
      )}

      {submitError && (
        <p className="login-message login-message-error" role="alert">
          {submitError}
        </p>
      )}

      <div className="item-form-actions">
        <button
          className="secondary-button"
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button className="primary-button" type="submit" disabled={submitting}>
          {submitting ? "Saving..." : "Add document"}
        </button>
      </div>
    </form>
  );
}

export default DocumentForm;
