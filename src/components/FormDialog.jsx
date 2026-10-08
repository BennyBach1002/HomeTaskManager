import { useEffect, useId } from "react";
import { HiXMark } from "react-icons/hi2";

function FormDialog({ title, onClose, children, className = "" }) {
  const titleId = useId();

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="form-dialog-backdrop">
      <section
        className={`form-dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="form-dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button
            className="icon-button"
            type="button"
            aria-label="Close form"
            onClick={onClose}
          >
            <HiXMark className="icon-base" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default FormDialog;
