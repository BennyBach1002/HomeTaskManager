import { useTranslation } from "../i18n.js";
import { FormDialog } from "./form/FormDialog.jsx";

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  className = "max-w-md",
  children,
}) {
  const { t } = useTranslation();

  return (
    <FormDialog title={title} onClose={onCancel} className={className}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-base-content/70">{message}</p>
        {children}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {cancelLabel ?? t("Cancel")}
          </button>
          <button type="button" className="btn btn-error" onClick={onConfirm}>
            {confirmLabel ?? t("Delete")}
          </button>
        </div>
      </div>
    </FormDialog>
  );
}
