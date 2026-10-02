import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HiArrowLeft, HiOutlineArrowDownTray, HiOutlineShare, HiXMark } from 'react-icons/hi2';
import AppLayout from '../components/AppLayout';
import { documents } from '../data/dummyData';

function DocumentDetailPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const document = documents.find((item) => item.id === id) || documents[0];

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
            <div className="section-title">{document.title}</div>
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
      ) : <>
      <section className="document-preview-card card-panel">
        <img src={document.preview} alt={document.title} className="document-preview" />
        <div className="preview-footer">
          <span>Page 1 of 8</span>
          <span>100%</span>
        </div>
      </section>

      <section className="property-card card-panel">
        <div className="meta-row">
          <span>Owner</span>
          <strong>{document.owner}</strong>
        </div>
        <div className="meta-row">
          <span>Policy no.</span>
          <strong>{document.policyNo}</strong>
        </div>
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
      </>}
    </AppLayout>
  );
}

export default DocumentDetailPage;
