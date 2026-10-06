import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  HiArrowLeft,
  HiPlus,
  HiOutlineEllipsisVertical,
} from "react-icons/hi2";
import AppLayout from "../components/AppLayout";
import SkeletonScreen from "../components/SkeletonScreen";
import FormDialog from "../components/FormDialog";
import { familyMembers } from "../data/dummyData";
import { addDocument } from "../store/documentsSlice";

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error(`Could not read image: ${file.name}`));
      }
    };
    reader.onerror = () =>
      reject(reader.error || new Error(`Could not read image: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

const createItemId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `document-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function DocumentsPage() {
  const [loading, setLoading] = useState(true);
  const [activeMember, setActiveMember] = useState("all");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [renewal, setRenewal] = useState("");
  const [file, setFile] = useState("");
  const [images, setImages] = useState([]);
  const [imageError, setImageError] = useState("");
  const dispatch = useDispatch();
  const documents = useSelector((state) => state.documents.items);
  const user = useSelector((state) => state.auth.user);
  

  console.log(user, "userRole");
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, []);

  const filteredDocuments = useMemo(() => {
    if (activeMember === "all") return documents;
    return documents.filter((doc) => doc.ownerId === activeMember);
  }, [activeMember, documents]);

  async function handleImageSelection(event) {
    const selectedFiles = Array.from(event.target.files || []);
    setImageError("");
    if (!selectedFiles.length) {
      setImages([]);
      return;
    }

    try {
      const loadedImages = await Promise.all(selectedFiles.map(readImage));
      setImages(loadedImages);
    } catch (error) {
      console.error("Could not read selected document images:", error);
      setImages([]);
      setImageError("Could not read the selected image. Please try another.");
    }
  }

  function handleAddDocument(event) {
    event.preventDefault();
    const owner = user?.displayName || user?.email || "Home member";

    dispatch(
      addDocument({
        id: createItemId(),
        title: title.trim(),
        images,
        preview: images[0] || null,
        renewal,
        file: file.trim(),
        date: new Date().toLocaleDateString(),
        owner,
        ownerId: user?.uid || "current-user",
        type: "Document",
        fileSize: "",
      }),
    );
    setTitle("");
    setRenewal("");
    setFile("");
    setImages([]);
    setImageError("");
    setActiveMember("all");
    setIsFormOpen(false);
  }

  function closeForm() {
    setIsFormOpen(false);
    setImageError("");
  }

  const header = (
    <div className="top-bar">
      <div className="header-nav docs-header">
        <Link to="/" className="back-link" aria-label="Back">
          <HiArrowLeft className="icon-base" />
        </Link>
        <div>
          <div className="section-title">Documents</div>
          <div className="section-subtitle">
            {filteredDocuments.length} files · safely stored
          </div>
        </div>
      </div>
      <button
        className="icon-button"
        type="button"
        aria-label="Add document"
        onClick={() => setIsFormOpen(true)}
      >
        <HiPlus className="icon-base" />
      </button>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="documents-screen">
      {loading ? (
        <SkeletonScreen />
      ) : (
        <>
          <section className="family-strip">
            <div className="family-members">
              {familyMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  className={`family-avatar ${member.id === activeMember ? "active" : ""}`}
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
                <h2>
                  {activeMember === "all"
                    ? "All documents"
                    : `${familyMembers.find((member) => member.id === activeMember)?.name || "Family"} documents`}
                </h2>
              </div>
              <span className="text-link muted">Recent</span>
            </div>

            {filteredDocuments.length ? (
              filteredDocuments.map((doc) => (
                <Link
                  to={`/document/${doc.id}`}
                  key={doc.id}
                  className="document-row"
                >
                  {doc.images?.[0] || doc.preview ? (
                    <img
                      className="doc-thumbnail"
                      src={doc.images?.[0] || doc.preview}
                      alt=""
                    />
                  ) : (
                    <div className="doc-icon">FILE</div>
                  )}
                  <div className="doc-meta">
                    <div className="doc-title">{doc.title}</div>
                    <div className="doc-subtext">
                      {doc.owner} · {doc.date}
                    </div>
                  </div>
                  <div className="doc-arrow">
                    <HiOutlineEllipsisVertical className="icon-base" />
                  </div>
                </Link>
              ))
            ) : (
              <p className="empty-state">Currently no documents</p>
            )}
          </section>
        </>
      )}

      {isFormOpen && (
        <FormDialog title="Add document" onClose={closeForm}>
          <form className="item-form" onSubmit={handleAddDocument}>
            <label className="item-form-field">
              <span>Title</span>
              <input
                autoFocus
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <label className="item-form-field">
              <span>Images</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageSelection}
              />
            </label>
            {imageError && (
              <p className="login-message login-message-error" role="alert">
                {imageError}
              </p>
            )}
            {images.length > 0 && (
              <div className="item-image-preview" aria-label="Selected images">
                {images.map((image, index) => (
                  <img key={image} src={image} alt={`Selected ${index + 1}`} />
                ))}
              </div>
            )}
            <label className="item-form-field">
              <span>Renewal date</span>
              <input
                type="date"
                value={renewal}
                onChange={(event) => setRenewal(event.target.value)}
                required
              />
            </label>
            <label className="item-form-field">
              <span>File (text or URL)</span>
              <input
                type="text"
                value={file}
                onChange={(event) => setFile(event.target.value)}
                placeholder="File name, reference, or URL"
                maxLength={500}
                required
              />
            </label>
            <div className="item-form-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={closeForm}
              >
                Cancel
              </button>
              <button className="primary-button" type="submit">
                Add document
              </button>
            </div>
          </form>
        </FormDialog>
      )}
    </AppLayout>
  );
}

export default DocumentsPage;
