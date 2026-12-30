import { useState } from 'react';
import { LogOut, Menu, Search, Settings, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Dropdown } from '../ui/Dropdown';
import { GlobalSearchModal } from './GlobalSearchModal';
import { NotificationCenter } from './NotificationCenter';
import { getInitials } from '../../utils/formatters';

export function DashboardHeader({
  title,
  user,
  onOpenMobileMenu,
  profilePath,
  settingsPath,
  switchPath,
  switchLabel,
  onLogout,
  showGlobalSearch = false,
}) {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="dash-header">
      <div className="dash-header__left">
        <button
          type="button"
          className="icon-btn dash-header__mobile-btn"
          aria-label="Open navigation menu"
          onClick={onOpenMobileMenu}
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        <h1 className="dash-header__title">{title}</h1>
      </div>

      <div className="dash-header__right">
        {showGlobalSearch ? (
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-label="Open global admin search"
            onClick={() => setSearchOpen(true)}
            style={{ gap: '0.45rem' }}
          >
            <Search size={14} aria-hidden="true" />
            <span>Search...</span>
          </button>
        ) : null}

        <NotificationCenter />

        <Dropdown
          trigger={
            <button
              type="button"
              className="profile-trigger"
              aria-label="Open user profile menu"
            >
              <span className="avatar">{getInitials(user.name)}</span>
              <span className="profile-trigger__name">{user.name}</span>
            </button>
          }
        >
          <div className="dropdown__header">
            <div className="text-sm font-semibold">{user.name}</div>
            <div className="text-xs text-muted">{user.email}</div>
          </div>
          {profilePath ? (
            <button
              type="button"
              className="dropdown__item"
              onClick={() => navigate(profilePath)}
            >
              <User size={15} aria-hidden="true" />
              Profile
            </button>
          ) : null}
          <button
            type="button"
            className="dropdown__item"
            onClick={() => navigate(settingsPath)}
          >
            <Settings size={15} aria-hidden="true" />
            Settings
          </button>
          {switchPath ? (
            <button
              type="button"
              className="dropdown__item"
              onClick={() => navigate(switchPath)}
            >
              <User size={15} aria-hidden="true" />
              {switchLabel}
            </button>
          ) : null}
          <div className="dropdown__divider" />
          <button
            type="button"
            className="dropdown__item dropdown__item--danger"
            onClick={onLogout}
          >
            <LogOut size={15} aria-hidden="true" />
            Logout
          </button>
        </Dropdown>
      </div>

      {showGlobalSearch ? (
        <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      ) : null}
    </header>
  );
}
