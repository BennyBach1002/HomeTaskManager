import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import FormDialog from "../components/FormDialog";
import DocumentForm from "../components/DocumentForm";
import { addDocument } from "../store/documentsSlice";
import { createDocument } from "../services/firebase";
import TablerIcon from "../components/TablerIcon";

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

const categoryBadgeTone = {
  utility: "badge-warning",
  insurance: "badge-info",
  property: "badge-primary",
  warranty: "badge-success",
  other: "badge-neutral",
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
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label="Back"
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <div className="truncate text-lg font-bold text-base-content">
            Household documents
          </div>
          <div className="text-sm text-base-content/60">
            {documents.length} {documents.length === 1 ? "document" : "documents"}
          </div>
        </div>
      </div>
      {canAddDocuments && (
        <button
          className="btn btn-primary btn-circle btn-sm"
          type="button"
          aria-label="Add document"
          onClick={() => setIsFormOpen(true)}
        >
          <TablerIcon icon="plus" className="size-5" />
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
        <section
          className="grid grid-cols-1 gap-4 py-3 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Household documents"
        >
          {sortedDocuments.map((item) => {
            const nextDate = item.dueDate || item.renewalDate;
            const amount =
              item.amount == null
                ? null
                : `${item.currency ? `${item.currency} ` : ""}${item.amount}`;

            const tone =
              categoryBadgeTone[item.category] || "badge-neutral";

            return (
              <Link
                to={`/document/${item.id}`}
                key={item.id}
                className="card overflow-hidden border border-base-content/10 bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                {item.images?.[0] ? (
                  <img
                    className="h-40 w-full object-cover"
                    src={item.images[0].downloadUrl}
                    alt=""
                  />
                ) : (
                  <div
                    className="grid h-40 w-full place-items-center bg-base-200 text-sm font-medium text-base-content/60"
                    aria-hidden="true"
                  >
                    <span className={`badge badge-soft ${tone}`}>
                      {categoryLabels[item.category] || "Document"}
                    </span>
                  </div>
                )}
                <div className="card-body gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className={`badge badge-soft badge-sm ${tone}`}>
                        {categoryLabels[item.category] || "Document"}
                      </span>
                      <h2 className="mt-2 break-words text-base font-semibold text-base-content">
                        {item.title}
                      </h2>
                    </div>
                    <TablerIcon icon="chevron-right" className="mt-1 size-5 text-base-content/40" />
                  </div>
                  {item.provider && (
                    <p className="text-sm text-base-content/60">
                      {item.provider}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-base-content/10 pt-3 text-xs text-base-content/60">
                    <span className="truncate">
                      {nextDate
                        ? `${item.dueDate ? "Due" : "Renewal"} ${formatDate(nextDate)}`
                        : item.images?.length
                          ? `${item.images.length} image${item.images.length === 1 ? "" : "s"}`
                          : "No date"}
                    </span>
                    {amount && (
                      <strong className="shrink-0 text-sm text-base-content">
                        {amount}
                      </strong>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <section className="card mt-3 bg-base-100 shadow-sm">
          <div className="card-body items-center gap-3 p-8 text-center">
          <h2 className="card-title text-lg">No household documents yet</h2>
          <p className="max-w-sm text-sm text-base-content/60">
            Add bills, warranties, insurance and other important household records.
          </p>
          {canAddDocuments ? (
            <button
              className="btn btn-primary mt-1"
              type="button"
              onClick={() => setIsFormOpen(true)}
            >
              <TablerIcon icon="plus" className="size-5" /> Add document
            </button>
          ) : (
            <p className="text-sm text-base-content/60">
              Only household admins can add documents.
            </p>
          )}
          </div>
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
