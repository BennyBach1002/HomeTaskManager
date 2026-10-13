import { useTranslation } from "../i18n.js";
function SkeletonScreen() {
  const { t } = useTranslation();
  return (
    <div
      className="flex min-h-full flex-col gap-4 py-3"
      role="status"
      aria-label={t("Loading")}
      aria-busy="true"
    >
      <div className="skeleton skeleton-animated h-12 w-2/5 rounded-xl" />
      <div className="skeleton skeleton-animated h-48 w-full rounded-2xl" />
      <div className="skeleton skeleton-animated h-16 w-full rounded-xl" />
      <div className="skeleton skeleton-animated h-16 w-4/5 rounded-xl" />
      <div className="skeleton skeleton-animated h-24 w-full rounded-xl" />
    </div>
  );
}

export default SkeletonScreen;
