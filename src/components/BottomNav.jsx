import { NavLink } from "react-router-dom";
import {
  HiOutlineHome,
  HiOutlineListBullet,
  HiOutlineUser,
  HiOutlineDocumentText,
  HiMiniHome,
  HiMiniListBullet,
  HiMiniUser,
  HiMiniDocumentText,
} from "react-icons/hi2";

const navItems = [
  { label: "Home", path: "/", outlineIcon: HiOutlineHome, filledIcon: HiMiniHome },
  { label: "Tasks", path: "/tasks", outlineIcon: HiOutlineListBullet, filledIcon: HiMiniListBullet },
  { label: "Documents", path: "/documents", outlineIcon: HiOutlineDocumentText, filledIcon: HiMiniDocumentText },
  { label: "Profile", path: "/profile", outlineIcon: HiOutlineUser, filledIcon: HiMiniUser },
];

function BottomNav() {
  return (
    <div className="bottom-nav-shell">
      <nav className="bottom-nav" aria-label="Main navigation">
        {navItems.map(({ label, path, outlineIcon: OutlineIcon, filledIcon: FilledIcon }) => (
          <NavLink
            key={label}
            to={path}
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
            end={path === "/"}
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <FilledIcon className="nav-icon" />
                ) : (
                  <OutlineIcon className="nav-icon" />
                )}
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default BottomNav;
