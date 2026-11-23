import { useTranslation } from "../i18n";
import { TablerIcon } from "./TablerIcon";

// Section-level load error: icon, message and a way to retry.
export function ErrorCard({
  title,
  message,
  onRetry = () => window.location.reload(),
  className = "",
}) {
  const { t } = useTranslation();

  return (
    <section
      className={`card border border-error/20 bg-base-100 shadow-sm ${className}`}
    >
      <div className="card-body items-center gap-3 p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-error/10 text-error">
          <TablerIcon icon="alert-circle" className="size-7" />
        </span>
        <h2 className="card-title text-base">{title}</h2>
        <p
          className="max-w-sm break-words text-sm text-base-content/70 [overflow-wrap:anywhere]"
          role="alert"
        >
          {message}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onRetry}
        >
          {t("Refresh")}
        </button>
      </div>
    </section>
  );
}
