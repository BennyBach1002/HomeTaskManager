import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiArrowLeft, HiPlus, HiOutlineEllipsisVertical } from 'react-icons/hi2';
import AppLayout from '../components/AppLayout';
import SkeletonScreen from '../components/SkeletonScreen';
import { documents, familyMembers } from '../data/dummyData';

function DocumentsPage() {
  const [loading, setLoading] = useState(true);
  const [activeMember, setActiveMember] = useState('all');

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredDocuments = useMemo(() => {
    if (activeMember === 'all') return documents;
    return documents.filter((doc) => doc.ownerId === activeMember);
  }, [activeMember]);

  const header = (
    <div className="top-bar">
        <div className="header-nav docs-header">
          <Link to="/" className="back-link" aria-label="Back">
            <HiArrowLeft className="icon-base" />
          </Link>
          <div>
            <div className="section-title">Documents</div>
            <div className="section-subtitle">{filteredDocuments.length} files · safely stored</div>
          </div>
        </div>
        <button className="icon-button" type="button" aria-label="Add document">
          <HiPlus className="icon-base" />
        </button>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="documents-screen">
      {loading ? <SkeletonScreen /> : <>
      <section className="family-strip">
        <div className="family-members">
          {familyMembers.map((member) => (
            <button
              key={member.id}
              type="button"
              className={`family-avatar ${member.id === activeMember ? 'active' : ''}`}
              style={{ background: member.gradient }}
              onClick={() => setActiveMember(member.id)}
              aria-label={`Show ${member.name} documents`}
            >
              {member.name.slice(0, 2)}
            </button>
          ))}
        </div>
      </section>

      <section className="document-list card-panel">
        <div className="panel-header compact">
          <div>
            <h2>{activeMember === 'all' ? 'All documents' : `${familyMembers.find((member) => member.id === activeMember)?.name || 'Family'} documents`}</h2>
          </div>
          <span className="text-link muted">Recent</span>
        </div>

        {filteredDocuments.map((doc) => (
          <Link to={`/document/${doc.id}`} key={doc.id} className="document-row">
            <div className="doc-icon">PDF</div>
            <div className="doc-meta">
              <div className="doc-title">{doc.title}</div>
              <div className="doc-subtext">{doc.owner} · {doc.date}</div>
            </div>
            <div className="doc-arrow"><HiOutlineEllipsisVertical className="icon-base" /></div>
          </Link>
        ))}
      </section>

      </>}
    </AppLayout>
  );
}

export default DocumentsPage;
