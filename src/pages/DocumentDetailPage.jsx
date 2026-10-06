import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import {
  HiArrowLeft,
  HiOutlineArrowDownTray,
  HiOutlineShare,
  HiXMark,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";

function DocumentDetailPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const document = useSelector((state) =>
    state.documents.items.find((item) => item.id === id),
  );
  const images = document?.images?.length
    ? document.images
    : document?.preview
      ? [document.preview]
      : [];

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, [id]);

  const header = (
    <div className="top-bar narrow-topbar">
        <div className="header-nav docs-header">
          <Link to="/documents" className="back-link" aria-label="Back">
            <HiArrowLeft className="icon-base" />
          </Link>
          <div>
            <div className="section-title">{document?.title || "Document"}</div>
          </div>
        </div>
        <button className="icon-button" type="button" aria-label="Close">
          <HiXMark className="icon-base" />
        </button>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="document-detail-screen">
      {loading ? (
        <div className="loading-shell detail-loading">
          <div className="skeleton-card tall" />
          <div className="skeleton-row" />
        </div>
      ) : !document ? (
        <div className="empty-state">Document not found.</div>
      ) : (
        <>
          <section className="document-preview-card card-panel">
            {images.length ? (
              <div className="document-image-gallery">
                {images.map((image, index) => (
                  <img
                    key={image}
                    src={image}
                    alt={`${document.title} image ${index + 1}`}
                    className="document-preview"
                  />
                ))}
              </div>
            ) : (
              <div className="document-image-empty">No images attached</div>
            )}
            <div className="preview-footer">
              <span>{images.length ? `${images.length} image${images.length === 1 ? "" : "s"}` : "No preview"}</span>
              <span>100%</span>
            </div>
          </section>

          <section className="property-card card-panel">
            <div className="meta-row">
              <span>Owner</span>
              <strong>{document.owner}</strong>
            </div>
            {document.policyNo && (
              <div className="meta-row">
                <span>Policy no.</span>
                <strong>{document.policyNo}</strong>
              </div>
            )}
            <div className="meta-row">
              <span>Renewal</span>
              <strong>{document.renewal}</strong>
            </div>
            <div className="meta-row">
              <span>File</span>
              <strong>{document.file}</strong>
            </div>
          </section>

          <div className="cta-row detail-buttons">
            <button className="secondary-button" type="button">
              <HiOutlineShare className="button-icon" /> Share
            </button>
            <button className="primary-button" type="button">
              <HiOutlineArrowDownTray className="button-icon" /> Download
            </button>
          </div>
        </>
      )}
    </AppLayout>
  );
}

export default DocumentDetailPage;
