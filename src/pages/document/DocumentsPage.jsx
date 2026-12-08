import { useTranslation } from "../../i18n.js";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { selectIsAdmin } from "../../store/authSlice.js";
import { createSelector } from "@reduxjs/toolkit";
import { Link } from "react-router-dom";
import { AppLayout } from "../../components/AppLayout.jsx";
import { SkeletonScreen } from "../../components/SkeletonScreen.jsx";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { DocumentForm } from "../../components/form/DocumentForm.jsx";
import { createDocument } from "../../services/firebase/index.js";
import { TablerIcon } from "../../components/TablerIcon.jsx";
import { ErrorScreen } from "../../components/ErrorScreen.jsx";
import { getLocale } from "../../i18n.js";
import { formatMoney } from "../../services/finance/currency.js";
import { formatDate } from "../../services/finance/dates.js";
import { DOCUMENT_CATEGORY_LABELS } from "../../services/documents/categories.js";
import { Alert } from "../../components/Alert.jsx";
import { MAX_DOCUMENTS } from "../../services/firebase/constants.js";

const SEARCH_DEBOUNCE_MS = 300;

const categoryBadgeTone = {
  utility: "badge-warning",
  insurance: "badge-info",
  property: "badge-primary",
  warranty: "badge-success",
  other: "badge-neutral",
};

const selectHouseholdMembers = createSelector(
  [(state) => state.members.byId],
  (membersById) => Object.values(membersById),
);

// Shows the category badge as a placeholder until the image has loaded,
// and keeps showing it if there is no image or the image fails to load.
function DocumentThumbnail({ src, label, tone }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative grid h-40 w-full place-items-center bg-base-200 text-sm font-medium text-base-content/60">
      {!loaded && (
        <span className={`badge badge-soft ${tone}`} aria-hidden="true">
          {label}
        </span>
      )}
      {src && !failed && (
        <img
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function DocumentsPage() {
  const { t } = useTranslation();
  const locale = getLocale();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const documents = useSelector((state) => state.documents.items);
  const documentsLoading = useSelector((state) => state.documents.loading);
  const documentsError = useSelector((state) => state.documents.error);
  const members = useSelector(selectHouseholdMembers);
  const user = useSelector((state) => state.auth.user);
  const canAddDocuments = useSelector(selectIsAdmin);
  const isFull = documents.length >= MAX_DOCUMENTS;

  const sortedDocuments = useMemo(
    () =>
      [...documents].sort((a, b) =>
        (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
      ),
    [documents],
  );

  // Only apply the typed text after the user pauses typing for 300ms.
  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedSearch(search),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const filteredDocuments = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    if (!term) return sortedDocuments;
    return sortedDocuments.filter((item) =>
      item.title?.toLowerCase().includes(term),
    );
  }, [sortedDocuments, debouncedSearch]);

  async function handleAddDocument(values) {
    await createDocument({
      ...values,
      householdId: user?.householdId,
      createdBy: user?.uid,
    });
    setIsFormOpen(false);
  }

  if (!documentsLoading && documentsError) {
    return (
      <ErrorScreen
        message={t("Could not load household documents: {{error}}", {
          error: documentsError,
        })}
      />
    );
  }

  const header = (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-ghost btn-sm"
          aria-label={t("Back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <div className="truncate text-lg font-bold text-base-content">
            {t("Household documents")}
          </div>
          <div className="text-sm text-base-content/60">
            {documents.length.toLocaleString(locale)}{" "}
            {documents.length === 1 ? t("document") : t("documents")}
          </div>
        </div>
      </div>
      {canAddDocuments && (
        <button
          disabled={isFull}
          className="btn btn-primary btn-circle btn-sm"
          type="button"
          aria-label={t("Add document")}
          onClick={() => setIsFormOpen(true)}
        >
          <TablerIcon icon="plus" className="size-5" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="documents-screen">
      {canAddDocuments && isFull && (
        <Alert
          type="warning"
          message={t("limit.documents", { max: MAX_DOCUMENTS })}
          className="mt-3"
        />
      )}
      {!documentsLoading && sortedDocuments.length > 0 && (
        <input
          type="text"
          placeholder={t("Search by name")}
          aria-label={t("Search by name")}
          className="input mt-3 max-w-sm"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}

      {documentsLoading ? (
        <SkeletonScreen />
      ) : sortedDocuments.length > 0 && filteredDocuments.length === 0 ? (
        <section className="card mt-3 bg-base-100 shadow-sm">
          <div className="card-body items-center p-8 text-center">
            <p className="text-sm text-base-content/60">
              {t("No documents match your search")}
            </p>
          </div>
        </section>
      ) : sortedDocuments.length ? (
        <section
          className="grid grid-cols-1 gap-4 py-3 sm:grid-cols-2 xl:grid-cols-3"
          aria-label={t("Household documents")}
        >
          {filteredDocuments.map((item) => {
            const nextDate = item.dueDate || item.renewalDate;
            const amount = formatMoney(item.amount, locale);

            const tone = categoryBadgeTone[item.category] || "badge-neutral";

            return (
              <Link
                to={`/document/${item.id}`}
                key={item.id}
                className="card overflow-hidden border border-base-content/10 bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <DocumentThumbnail
                  key={item.images?.[0]?.downloadUrl}
                  src={item.images?.[0]?.downloadUrl}
                  label={t(DOCUMENT_CATEGORY_LABELS[item.category] || "Document")}
                  tone={tone}
                />
                <div className="card-body gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className={`badge badge-soft badge-sm ${tone}`}>
                        {t(DOCUMENT_CATEGORY_LABELS[item.category] || "Document")}
                      </span>
                      <h2 className="mt-2 break-words text-base font-semibold text-base-content">
                        {item.title}
                      </h2>
                    </div>
                    <TablerIcon
                      icon="chevron-right"
                      className="mt-1 size-5 text-base-content/40"
                    />
                  </div>
                  {item.provider && (
                    <p className="text-sm text-base-content/60">
                      {item.provider}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-base-content/10 pt-3 text-xs text-base-content/60">
                    <span className="truncate">
                      {nextDate
                        ? `${t(item.dueDate ? "Due" : "Renewal")} ${formatDate(nextDate, locale)}`
                        : item.images?.length
                          ? t(
                              item.images.length === 1
                                ? "{{count}} image"
                                : "{{count}} images",
                              {
                                count:
                                  item.images.length.toLocaleString(locale),
                              },
                            )
                          : t("No date")}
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
            <h2 className="card-title text-lg">
              {t("No household documents yet")}
            </h2>
            <p className="max-w-sm text-sm text-base-content/60">
              {t(
                "Add bills, warranties, insurance and other important household records.",
              )}
            </p>
            {canAddDocuments ? (
              <button
                className="btn btn-primary mt-1"
                type="button"
                onClick={() => setIsFormOpen(true)}
              >
                <TablerIcon icon="plus" className="size-5" />
                {t("Add document")}
              </button>
            ) : (
              <p className="text-sm text-base-content/60">
                {t("Only household admins can add documents.")}
              </p>
            )}
          </div>
        </section>
      )}

      {isFormOpen && canAddDocuments && (
        <FormDialog
          title={t("Add household document")}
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

export { DocumentsPage };
