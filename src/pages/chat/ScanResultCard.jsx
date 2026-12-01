import { getLocale, useTranslation } from "../../i18n.js";
import { DOCUMENT_CATEGORY_LABELS } from "../../services/documents/categories.js";
import { BILLING_CYCLES } from "../../services/finance/bills.js";
import { formatMoney } from "../../services/finance/currency.js";
import { formatDate } from "../../services/finance/dates.js";
import { Alert } from "../../components/Alert";
import { PhotoStrip } from "./ChatScanPanel.jsx";

// What the scan read, waiting for the user to save, correct or drop it.
export function ScanResultCard({ scan }) {
  const { t } = useTranslation();
  const locale = getLocale();
  const { values } = scan;
  const cycle = BILLING_CYCLES.find((item) => item.value === values.billingCycle);
  const date = (value) => (value ? formatDate(value, locale) : "");
  const rows = [
    ["Document name", values.title],
    ["Category", t(DOCUMENT_CATEGORY_LABELS[values.category])],
    ["Provider", values.provider],
    ["Account, policy or reference number", values.referenceNumber],
    ["Amount (VND)", formatMoney(values.amount, locale)],
    ["Billing cycle", cycle ? t(cycle.label) : ""],
    ["Next payment due", date(values.dueDate)],
    ["Renewal date", date(values.renewalDate)],
    ["Billing period starts", date(values.billingPeriodStart)],
    ["Billing period ends", date(values.billingPeriodEnd)],
    ["Notes", values.description],
  ].filter(([, value]) => value);

  return (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body gap-3 p-4">
        <h2 className="card-title text-base">{t("scan.chat.confirmTitle")}</h2>
        <PhotoStrip photos={scan.photos} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-base-content/60">{t(label)}</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <Alert type="info" showIcon message={t("scan.chat.check")} />
        {scan.error && <Alert type="error" showIcon message={scan.error} />}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            disabled={scan.saving}
            onClick={scan.cancel}
          >
            {t("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn-soft btn-primary btn-sm"
            disabled={scan.saving}
            onClick={scan.edit}
          >
            {t("scan.chat.edit")}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={scan.saving}
            onClick={scan.confirm}
          >
            {scan.saving && <span className="loading loading-spinner loading-xs" />}
            {t("chat.action.confirm")}
          </button>
        </div>
      </div>
    </section>
  );
}
