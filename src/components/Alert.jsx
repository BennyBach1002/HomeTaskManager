import { TablerIcon } from "./TablerIcon";

// Full class names are listed so Tailwind can detect them at build time.
const TYPES = {
  error: { className: "alert-error", icon: "alert-circle", role: "alert" },
  warning: { className: "alert-warning", icon: "alert-triangle", role: "alert" },
  success: { className: "alert-success", icon: "circle-check", role: "status" },
  info: { className: "alert-info", icon: "info-circle", role: "status" },
};

// Inline message box. Errors and warnings are announced right away
// (role="alert"); success and info are announced politely (role="status").
export function Alert({
  type = "info",
  message,
  showIcon = false,
  action = null,
  className = "",
  children,
}) {
  const content = children ?? message;
  if (!content) return null;

  const { className: typeClass, icon, role } = TYPES[type] ?? TYPES.info;

  return (
    <div
      role={role}
      className={`alert alert-soft ${typeClass} text-sm ${className}`}
    >
      {showIcon && <TablerIcon icon={icon} className="size-5" />}
      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
        {content}
      </span>
      {action}
    </div>
  );
}
