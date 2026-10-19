import { useState } from "react";
import { useTranslation } from "../../i18n.js";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import ErrorScreen from "../../components/ErrorScreen.jsx";
import { getLocale } from "../../i18n.js";
import { deleteDocument } from "../../services/firebase/index.js";
import { removeDocument } from "../../store/documentsSlice.js";

const categoryLabels = {
  utility: "Utility / bill",
  insurance: "Insurance",
  property: "Property",
  warranty: "Warranty",
  other: "Other",
};

const formatDate = (value, locale) => {
  if (!value) return "";
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
};

const formatAmount = (amount, currency, locale) => {
  if (amount == null) return null;
  const numericAmount = Number(amount);
  const value =
    String(amount).trim() && Number.isFinite(numericAmount)
      ? numericAmount.toLocaleString(locale)
      : amount;
  return `${currency ? `${currency} ` : ""}${value}`;
};

function DocumentDetailPage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Modal open/close state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const loading = useSelector((state) => state.documents.loading);
  const error = useSelector((state) => state.documents.error);
  const members = useSelector((state) => state.members.byId);
  const user = useSelector((state) => state.auth.user);
  const userIsAdmin = user?.role === "admin";
  const document = useSelector((state) =>
    state.documents.items.find((item) => item.id === id),
  );
  const responsibleMember = document?.responsibleMemberId
    ? members[document.responsibleMemberId]?.displayName
    : null;
  const amount = formatAmount(document?.amount, document?.currency, locale);

  const handleDelete = async () => {
    try {
      // 1. Delete from Firebase Firestore & Storage
      await deleteDocument(document.id, document.images);

      // 2. Remove from Redux state
      dispatch(removeDocument(document.id));

      // 3. Close modal & navigate back
      setIsDeleteModalOpen(false);
      navigate("/documents");
    } catch (err) {
      console.error("Failed to delete document:", err);
    }
  };
  if (!loading && error) {
    return (
      <ErrorScreen
        message={t("Could not load this document: {{error}}", { error })}
      />
    );
  }

  const header = (
    <div className="flex items-center gap-3 py-2">
      <Link
        to="/documents"
        className="btn btn-circle btn-ghost btn-sm"
        aria-label={t("Back")}
      >
        <TablerIcon icon="arrow-left" className="size-5" />
      </Link>
      <div className="min-w-0">
        <div className="truncate text-lg font-bold text-base-content">
          {document?.title || t("Document")}
        </div>
        <div className="text-sm text-base-content/60">
          {document?.category
            ? t(categoryLabels[document.category] || "Other")
            : null}
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="document-detail-screen">
      {loading ? (
        <SkeletonScreen />
      ) : !document ? (
        <div className="py-8 text-center text-sm text-base-content/60">
          {t("Document not found.")}
        </div>
      ) : (
        <div className="flex flex-col gap-4 py-3">
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body p-3">
              {document.images?.length ? (
                <div className="flex flex-col gap-3">
                  {document.images.map((image, index) => (
                    <a
                      key={image.storagePath || image.downloadUrl}
                      href={image.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex flex-col gap-2 text-xs text-base-content/60"
                    >
                      <img
                        src={image.downloadUrl}
                        alt={t("{{title}} image {{number}}", {
                          title: document.title,
                          number: (index + 1).toLocaleString(locale),
                        })}
                        className="max-h-[min(65vh,640px)] w-full rounded-xl bg-base-200 object-contain"
                      />
                      <span>
                        {image.name ||
                          t("Image {{number}}", {
                            number: (index + 1).toLocaleString(locale),
                          })}
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="grid min-h-40 place-items-center rounded-xl bg-base-200 text-sm text-base-content/60">
                  {t("No images attached")}
                </div>
              )}
            </div>
          </section>

          <section className="card bg-base-100 shadow-sm">
            <div className="card-body divide-y divide-base-content/10 p-4">
              {document.provider && (
                <div className="flex items-start justify-between gap-4 py-3 first:pt-0">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Provider")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {document.provider}
                  </strong>
                </div>
              )}
              {document.referenceNumber && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Reference number")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {document.referenceNumber}
                  </strong>
                </div>
              )}
              {amount && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Amount")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {amount}
                  </strong>
                </div>
              )}
              {(document.billingPeriodStart || document.billingPeriodEnd) && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Billing period")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {formatDate(document.billingPeriodStart, locale) || "—"} –{" "}
                    {formatDate(document.billingPeriodEnd, locale) || "—"}
                  </strong>
                </div>
              )}
              {document.dueDate && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Payment due")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {formatDate(document.dueDate, locale)}
                  </strong>
                </div>
              )}
              {document.renewalDate && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Renewal date")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {formatDate(document.renewalDate, locale)}
                  </strong>
                </div>
              )}
              {responsibleMember && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Responsible member")}
                  </span>
                  <strong className="text-right text-sm font-medium text-base-content">
                    {responsibleMember}
                  </strong>
                </div>
              )}
              {document.description && (
                <div className="space-y-2 py-3 last:pb-0">
                  <span className="block text-sm text-base-content/60">
                    {t("Notes")}
                  </span>
                  <p className="whitespace-pre-wrap text-sm text-base-content">
                    {document.description}
                  </p>
                </div>
              )}
            </div>

            {userIsAdmin && (
              <div className="p-4 pt-0">
                <button
                  type="button"
                  className="btn btn-error btn-soft w-full gap-2"
                  onClick={() => setIsDeleteModalOpen(true)}
                >
                  <span className="icon-[tabler--trash] size-5"></span>
                  {t("Delete Document")}
                </button>
              </div>
            )}
          </section>

          {/* FlyonUI Confirmation Modal */}
          {isDeleteModalOpen && (
            <div className="overlay modal modal-open fixed inset-0 z-50 flex items-center justify-center bg-black/50">
              <div className="modal-dialog max-w-md w-full p-4">
                <div className="modal-content bg-base-100 rounded-xl shadow-lg p-6 space-y-4">
                  <div className="flex items-center gap-3 text-error">
                    <span className="icon-[tabler--alert-triangle] size-7"></span>
                    <h3 className="text-lg font-bold text-base-content">
                      {t("Delete Document")}
                    </h3>
                  </div>

                  <p className="text-sm text-base-content/70">
                    {t(
                      "Are you sure you want to delete this document? This action cannot be undone.",
                    )}
                  </p>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setIsDeleteModalOpen(false)}
                    >
                      {t("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-error"
                      onClick={handleDelete}
                    >
                      {t("Delete")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AppLayout>
  );
}

export default DocumentDetailPage;
