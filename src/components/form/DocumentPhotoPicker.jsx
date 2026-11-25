import { useRef } from "react";
import { useTranslation } from "../../i18n.js";
import { TablerIcon } from "../TablerIcon.jsx";

// The privacy warning and the two ways to add a photo. Used by the document form and
// the chat, so both warn the same way before anything is sent.
function DocumentPhotoPicker({ disabled = false, onFiles }) {
  const { t } = useTranslation();
  const cameraRef = useRef(null);
  const libraryRef = useRef(null);

  function handleChange(event) {
    const files = Array.from(event.target.files || []);
    // Lets the same photo be picked again.
    event.target.value = "";
    if (files.length) onFiles(files);
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-base-content/60">{t("scan.warning")}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-soft btn-primary btn-sm"
          disabled={disabled}
          onClick={() => cameraRef.current?.click()}
        >
          <TablerIcon icon="camera" className="size-5" />
          {t("scan.takePhoto")}
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          disabled={disabled}
          onClick={() => libraryRef.current?.click()}
        >
          <TablerIcon icon="photo" className="size-5" />
          {t("scan.choosePhoto")}
        </button>
      </div>
      <input
        ref={cameraRef}
        className="hidden"
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t("scan.takePhoto")}
        onChange={handleChange}
      />
      <input
        ref={libraryRef}
        className="hidden"
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        aria-label={t("scan.choosePhoto")}
        onChange={handleChange}
      />
    </div>
  );
}

export { DocumentPhotoPicker };
