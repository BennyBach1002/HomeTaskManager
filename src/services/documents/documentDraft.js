// The values a new document starts from, as DocumentForm holds them.
export const EMPTY_DOCUMENT_VALUES = {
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
};

// Bills repeat monthly by default; other records are one-off.
export const defaultBillingCycle = (category) =>
  category === "utility" ? "monthly" : "one-time";

// Adds what a scan read to `values`. Text the user already has stays. The category and
// billing cycle only hold defaults until then, so the scan replaces those.
export function mergeDraft(values, draft) {
  const merged = { ...values };
  const category = draft.category || values.category;
  merged.category = category;
  merged.billingCycle =
    draft.billingCycle ||
    (category === values.category ? values.billingCycle : defaultBillingCycle(category));
  for (const [key, value] of Object.entries(draft)) {
    if (key === "category" || key === "billingCycle") continue;
    if (value && !merged[key]) merged[key] = value;
  }
  return merged;
}
