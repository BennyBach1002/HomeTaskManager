import { useTranslation } from "../i18n.js";
import { NavLink } from "react-router-dom";
import TablerIcon from "./TablerIcon";

const navItems = [
  { label: "Home", path: "/", outlineIcon: "home", filledIcon: "home-2" },
  { label: "Tasks", path: "/tasks", outlineIcon: "list-details", filledIcon: "list-details" },
  { label: "Documents", path: "/documents", outlineIcon: "file", filledIcon: "file" },
  { label: "Chat", labelKey: "chat.nav", path: "/chat", outlineIcon: "sparkles", filledIcon: "sparkles" },
  { label: "Profile", path: "/profile", outlineIcon: "user-circle", filledIcon: "user-circle" },
];

function BottomNav() {
  const { t } = useTranslation();
  return (
    <div className="z-10 w-full shrink-0 touch-pan-x overscroll-none bg-base-100/80 px-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-2 backdrop-blur-sm">
      <nav
        className="mx-auto grid w-full max-w-[1920px] grid-cols-5 px-1.5 overscroll-none"
        aria-label={t("Main navigation")}
      >
        {navItems.map(({ label, labelKey, path, outlineIcon, filledIcon }) => (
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

export default BottomNav;
