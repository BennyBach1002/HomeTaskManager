import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { HiArrowLeft, HiMiniChevronRight, HiPlus } from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import FormDialog from "../components/FormDialog";
import DocumentForm from "../components/DocumentForm";
import { addDocument } from "../store/documentsSlice";
import { createDocument } from "../services/firebase";

const categoryLabels = {
  utility: "Utility / bill",
  insurance: "Insurance",
  property: "Property",
  warranty: "Warranty",
  other: "Other",
};

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

function DocumentsPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const dispatch = useDispatch();
  const documents = useSelector((state) => state.documents.items);
  const documentsLoading = useSelector((state) => state.documents.loading);
  const documentsError = useSelector((state) => state.documents.error);
  const members = useSelector((state) => Object.values(state.members.byId));
  const user = useSelector((state) => state.auth.user);
  const canAddDocuments = user?.role === "admin";

  const sortedDocuments = useMemo(
    () =>
      [...documents].sort((a, b) =>
        (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
      ),
    [documents],
  );

  async function handleAddDocument(values) {
    const created = await createDocument({
      ...values,
      householdId: user?.householdId,
      createdBy: user?.uid,
    });
    dispatch(addDocument(created));
    setIsFormOpen(false);
  }

  const header = (
    <div className="top-bar">
      <div className="header-nav docs-header">
        <Link to="/" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        <div>
          <div className="section-title">Household documents</div>
          <div className="section-subtitle">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </div>
        </div>
      </div>
      {canAddDocuments && (
        <button
          className="icon-button"
          type="button"
          aria-label="Add document"
          onClick={() => setIsFormOpen(true)}
        >
          <HiPlus className="icon-base" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="documents-screen">
      {documentsLoading ? (
        <SkeletonScreen />
      ) : documentsError ? (
        <p className="empty-state" role="alert">
          Could not load household documents.
        </p>
      ) : sortedDocuments.length ? (
        <section className="document-grid" aria-label="Household documents">
          {sortedDocuments.map((item) => {
            const nextDate = item.dueDate || item.renewalDate;
            const amount =
              item.amount == null
                ? null
                : `${item.currency ? `${item.currency} ` : ""}${item.amount}`;

            return (
              <Link
                to={`/document/${item.id}`}
                key={item.id}
                className="document-card card-panel"
              >
                {item.images?.[0] ? (
                  <img
                    className="document-card-image"
                    src={item.images[0].downloadUrl}
                    alt=""
                  />
                ) : (
                  <div className="document-card-placeholder" aria-hidden="true">
                    {categoryLabels[item.category] || "Document"}
                  </div>
                )}
                <div className="document-card-content">
                  <div className="document-card-heading">
                    <div>
                      <span className="document-category">
                        {categoryLabels[item.category] || "Document"}
                      </span>
                      <h2 className="doc-title">{item.title}</h2>
                    </div>
                    <HiMiniChevronRight className="doc-arrow" />
                  </div>
                  {item.provider && (
                    <p className="document-card-provider">{item.provider}</p>
                  )}
                  <div className="document-card-footer">
                    <span>
                      {nextDate
                        ? `${item.dueDate ? "Due" : "Renewal"} ${formatDate(nextDate)}`
                        : item.images?.length
                          ? `${item.images.length} image${item.images.length === 1 ? "" : "s"}`
                          : "No date"}
                    </span>
                    {amount && <strong>{amount}</strong>}
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <section className="documents-empty card-panel">
          <h2>No household documents yet</h2>
          <p>Add bills, warranties, insurance and other important household records.</p>
          {canAddDocuments ? (
            <button
              className="primary-button"
              type="button"
              onClick={() => setIsFormOpen(true)}
            >
              <HiPlus className="button-icon" /> Add document
            </button>
          ) : (
            <p className="documents-permission-note">
              Only household admins can add documents.
            </p>
          )}
        </section>
      )}

      {isFormOpen && canAddDocuments && (
        <FormDialog
          title="Add household document"
          className="document-form-dialog"
          onClose={() => setIsFormOpen(false)}
        >
          <DocumentForm
            members={members}
            onSubmit={handleAddDocument}
            onCancel={() => setIsFormOpen(false)}
          />
        </FormDialog>
      )}
    </AppLayout>
  );
}

export default DocumentsPage;
