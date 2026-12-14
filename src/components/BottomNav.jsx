import { useTranslation } from "../i18n.js";
import { useSelector } from "react-redux";
import { NavLink } from "react-router-dom";
import { TablerIcon } from "./TablerIcon";

// householdOnly items lead to routes that HouseholdGate in App.jsx closes to a user
// without a household.
const navItems = [
  { label: "Home", path: "/", outlineIcon: "home", filledIcon: "home-2" },
  { label: "IoT", path: "/smart-home", outlineIcon: "smart-home", filledIcon: "smart-home", householdOnly: true },
  { label: "Documents", path: "/documents", outlineIcon: "file", filledIcon: "file", householdOnly: true },
  { label: "Chat", labelKey: "chat.nav", path: "/chat", outlineIcon: "sparkles", filledIcon: "sparkles", householdOnly: true },
  { label: "Profile", path: "/profile", outlineIcon: "user-circle", filledIcon: "user-circle" },
];

function BottomNav() {
  const { t } = useTranslation();
  const householdId = useSelector((state) => state.auth.user?.householdId);
  const items = householdId
    ? navItems
    : navItems.filter((item) => !item.householdOnly);
  return (
    <div className="z-10 w-full shrink-0 touch-pan-x overscroll-none border-t border-base-content/10 bg-base-100/80 px-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-2 backdrop-blur-sm">
      <nav
        className={`mx-auto grid w-full max-w-[1920px] px-1.5 overscroll-none ${householdId ? "grid-cols-5" : "grid-cols-2"}`}
        aria-label={t("Main navigation")}
      >
        {items.map(({ label, labelKey, path, outlineIcon, filledIcon }) => (
          <NavLink
            key={label}
            to={path}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-[3px] rounded-xl px-1 py-2 text-[0.6875rem] font-medium no-underline transition-colors ${
                isActive
                  ? "text-primary-readable"
                  : "text-base-content/60 hover:text-base-content"
              }`
            }
            end={path === "/"}
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <TablerIcon icon={filledIcon} className="size-[1.1rem]" />
                ) : (
                  <TablerIcon icon={outlineIcon} className="size-[1.1rem]" />
                )}
                <span>{t(labelKey ?? label)}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export { BottomNav };
