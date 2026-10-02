import { NavLink } from 'react-router-dom';
import {
  HiMiniHome,
  HiMiniListBullet,
  HiMiniUser,
  HiMiniSparkles,
} from 'react-icons/hi2';

const navItems = [
  { label: 'Home', path: '/', icon: HiMiniHome },
  { label: 'Tasks', path: '/tasks', icon: HiMiniListBullet },
  { label: 'Insights', path: '/documents', icon: HiMiniSparkles },
  { label: 'Profile', path: '/profile', icon: HiMiniUser },
];

function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {navItems.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={label}
          to={path}
          className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
          end={path === '/'}
        >
          <Icon className="nav-icon" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default BottomNav;
