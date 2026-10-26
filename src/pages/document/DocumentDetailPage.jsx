import { useState } from "react";
import { useTranslation } from "../../i18n.js";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import SkeletonScreen from "../../components/SkeletonScreen.jsx";
import TablerIcon from "../../components/TablerIcon.jsx";
import ErrorScreen from "../../components/ErrorScreen.jsx";
import { getLocale } from "../../i18n.js";
import {
  deleteDocument,
  markDocumentPaid,
} from "../../services/firebase/index.js";
import { patchDocument, removeDocument } from "../../store/documentsSlice.js";
import FormDialog from "../../components/form/FormDialog.jsx";
import { ExpenseForm } from "../../components/form/ExpenseForm.jsx";
import { formatMoney } from "../../services/finance/currency.js";
import {
  getBillingCycle,
  getPaymentDefaults,
  isBillSettled,
  isRecurringBill,
} from "../../services/finance/bills.js";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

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


// Lazy-loaded image. Shows the placeholder text ("Image 1", ...) until the
// image has loaded, and keeps showing it if the image fails to load.
function LazyImage({ src, alt, placeholder }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <span className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-base-200">
      {!loaded && (
        <span className="text-sm font-medium text-base-content/60">
          {placeholder}
        </span>
      )}
      {src && !failed && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </span>
  );
}

function DocumentDetailPage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Modal open/close state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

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

  const amount = formatMoney(document?.amount, locale);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const canMarkPaid =
    Boolean(document) &&
    !isBillSettled(document) &&
    (isRecurringBill(document) || document.amount != null);

  const handleMarkPaid = async (payment) => {
    const { documentUpdates } = await markDocumentPaid(document, payment, {
      createdBy: user.uid,
    });
    dispatch(patchDocument({ id: document.id, changes: documentUpdates }));
    setIsPayOpen(false);
  };

  // The document is passed in rather than read from the selector: the React
  // Compiler reads a closure's property paths during render, and `document`
  // is undefined while loading, for a bad link, or right after deleting.
  const handleDelete = async (target) => {
    try {
      // 1. Delete from Firebase Firestore & Storage
      await deleteDocument(target.id, target.images);

      // 2. Remove from Redux state
      dispatch(removeDocument(target.id));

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

  const documentTitle = document?.title ?? "";
  const documentCategory = document?.category;
  const previewSlides = (document?.images ?? []).map((image, index) => ({
    src: image.downloadUrl,
    alt: t("{{title}} image {{number}}", {
      title: documentTitle,
      number: (index + 1).toLocaleString(locale),
    }),
  }));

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
          {documentTitle || t("Document")}
        </div>
        <div className="text-sm text-base-content/60">
          {documentCategory
            ? t(categoryLabels[documentCategory] || "Other")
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
                <div className="flex flex-col items-center gap-3">
                  <button
                    type="button"
                    className=" mb-6 w-full max-w-sm cursor-zoom-in rounded-sm"
                    aria-label={t("Open image preview")}
                    onClick={() => setIsPreviewOpen(true)}
                  >
                    {document.images.slice(0, 3).map((image, index) => (
                      <LazyImage
                        key={image.storagePath || image.downloadUrl}
                        src={image.downloadUrl}
                        alt={previewSlides[index].alt}
                        placeholder={t("Image {{number}}", {
                          number: (index + 1).toLocaleString(locale),
                        })}
                      />
                    ))}
                  </button>
                  <span className="text-xs text-base-content/60">
                    {t(
                      document.images.length === 1
                        ? "{{count}} image"
                        : "{{count}} images",
                      {
                        count: document.images.length.toLocaleString(locale),
                      },
                    )}
                  </span>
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
              <div className="flex items-start justify-between gap-4 py-3">
                <span className="shrink-0 text-sm text-base-content/60">
                  {t("Billing cycle")}
                </span>
                <strong className="text-right text-sm font-medium text-base-content">
                  {t(getBillingCycle(document).label)}
                </strong>
              </div>
              {(document.lastPaidAt || isBillSettled(document)) && (
                <div className="flex items-start justify-between gap-4 py-3">
                  <span className="shrink-0 text-sm text-base-content/60">
                    {t("Last paid")}
                  </span>
                  <strong className="text-right text-sm font-medium text-success">
                    {document.lastPaidAt
                      ? formatDate(document.lastPaidAt, locale)
                      : t("Paid")}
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

            {canMarkPaid && (
              <div className="p-4 pt-0">
                <button
                  type="button"
                  className="btn btn-primary w-full gap-2"
                  onClick={() => setIsPayOpen(true)}
                >
                  <TablerIcon icon="circle-check" className="size-5" />
                  {t("Mark as paid")}
                </button>
              </div>
            )}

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
                      onClick={() => handleDelete(document)}
                    >
                      {t("Delete")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {isPayOpen && (
            <FormDialog
              title={t("Mark {{title}} as paid", { title: document.title })}
              onClose={() => setIsPayOpen(false)}
            >
              <ExpenseForm
                initialValues={getPaymentDefaults(document)}
                showCategory={false}
                coverage={isRecurringBill(document) ? "always" : "none"}
                hint={
                  isRecurringBill(document)
                    ? t(
                        "Paying for several months at once? Extend the period and the monthly cost is spread across it.",
                      )
                    : ""
                }
                submitLabel={t("Mark as paid")}
                onSubmit={handleMarkPaid}
                onCancel={() => setIsPayOpen(false)}
              />
            </FormDialog>
          )}

          <Lightbox
            open={isPreviewOpen}
            close={() => setIsPreviewOpen(false)}
            slides={previewSlides}
            plugins={[Zoom]}
          />
        </div>
      )}
    </AppLayout>
  );
}

export default DocumentDetailPage;
