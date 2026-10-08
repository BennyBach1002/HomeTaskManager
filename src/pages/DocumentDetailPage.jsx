import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { HiArrowLeft } from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";

const categoryLabels = {
  utility: "Utility / bill",
  insurance: "Insurance",
  property: "Property",
  warranty: "Warranty",
  other: "Other",
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
};

function DocumentDetailPage() {
  const { id } = useParams();
  const loading = useSelector((state) => state.documents.loading);
  const error = useSelector((state) => state.documents.error);
  const members = useSelector((state) => state.members.byId);
  const document = useSelector((state) =>
    state.documents.items.find((item) => item.id === id),
  );
  const responsibleMember = document?.responsibleMemberId
    ? members[document.responsibleMemberId]?.displayName
    : null;
  const amount =
    document?.amount == null
      ? null
      : `${document.currency ? `${document.currency} ` : ""}${document.amount}`;

  const header = (
    <div className="top-bar narrow-topbar">
      <div className="header-nav docs-header">
        <Link to="/documents" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        <div>
          <div className="section-title">{document?.title || "Document"}</div>
          <div className="section-subtitle">
            {categoryLabels[document?.category] || ""}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="document-detail-screen">
      {loading ? (
        <SkeletonScreen />
      ) : error ? (
        <p className="empty-state" role="alert">
          Could not load this document.
        </p>
      ) : !document ? (
        <div className="empty-state">Document not found.</div>
      ) : (
        <>
          <section className="document-preview-card card-panel">
            {document.images?.length ? (
              <div className="document-image-gallery">
                {document.images.map((image, index) => (
                  <a
                    key={image.storagePath || image.downloadUrl}
                    href={image.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="document-image-link"
                  >
                    <img
                      src={image.downloadUrl}
                      alt={`${document.title} image ${index + 1}`}
                      className="document-preview"
                    />
                    <span>{image.name || `Image ${index + 1}`}</span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="document-image-empty">No images attached</div>
            )}
          </section>

          <section className="property-card card-panel">
            {document.provider && (
              <div className="meta-row">
                <span>Provider</span>
                <strong>{document.provider}</strong>
              </div>
            )}
            {document.referenceNumber && (
              <div className="meta-row">
                <span>Reference number</span>
                <strong>{document.referenceNumber}</strong>
              </div>
            )}
            {amount && (
              <div className="meta-row">
                <span>Amount</span>
                <strong>{amount}</strong>
              </div>
            )}
            {(document.billingPeriodStart || document.billingPeriodEnd) && (
              <div className="meta-row">
                <span>Billing period</span>
                <strong>
                  {formatDate(document.billingPeriodStart) || "—"} –{" "}
                  {formatDate(document.billingPeriodEnd) || "—"}
                </strong>
              </div>
            )}
            {document.dueDate && (
              <div className="meta-row">
                <span>Payment due</span>
                <strong>{formatDate(document.dueDate)}</strong>
              </div>
            )}
            {document.renewalDate && (
              <div className="meta-row">
                <span>Renewal date</span>
                <strong>{formatDate(document.renewalDate)}</strong>
              </div>
            )}
            {responsibleMember && (
              <div className="meta-row">
                <span>Responsible member</span>
                <strong>{responsibleMember}</strong>
              </div>
            )}
            {document.description && (
              <div className="meta-row document-description">
                <span>Notes</span>
                <p>{document.description}</p>
              </div>
            )}
          </section>
        </>
      )}
    </AppLayout>
  );
}

export default DocumentDetailPage;
