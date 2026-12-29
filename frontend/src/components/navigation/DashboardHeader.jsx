import { Bell, LogOut, Menu, Search, Settings, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Dropdown } from '../ui/Dropdown';
import { getInitials } from '../../utils/formatters';
import { useToast } from '../../hooks/useToast';

export function DashboardHeader({
  title,
  user,
  onOpenMobileMenu,
  profilePath,
  settingsPath,
  switchPath,
  switchLabel,
  onLogout,
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  return (
    <header className="dash-header">
      <div className="dash-header__left">
        <button
          type="button"
          className="icon-btn dash-header__mobile-btn"
          aria-label="Open navigation menu"
          onClick={onOpenMobileMenu}
        >
          <Menu size={18} />
        </button>
        <h1 className="dash-header__title">{title}</h1>
      </div>

      <div className="dash-header__right">
        <div className="dash-header__search">
          <div className="search-bar">
            <Search size={14} className="search-bar__icon" aria-hidden="true" />
            <input
              type="text"
              className="input input--with-left"
              placeholder="Quick search (demo)..."
              aria-label="Dashboard quick search placeholder"
              onKeyDown={(event) => {
                if (event.key === 'Enter' && event.currentTarget.value.trim()) {
                  showToast({
                    title: 'Demo Search',
                    message: `Global search for "${event.currentTarget.value.trim()}" will connect to the API in a later step.`,
                    variant: 'info',
                  });
                }
              }}
            />
          </div>
        </div>

        <Dropdown
          trigger={
            <button
              type="button"
              className="icon-btn"
              aria-label="Notifications"
            >
              <Bell size={17} />
              <span className="notif-dot" aria-hidden="true" />
            </button>
          }
        >
          <div className="dropdown__header">
            <div className="text-sm font-semibold">Notifications (Demo)</div>
          </div>
          <button
            type="button"
            className="dropdown__item"
            onClick={() =>
              showToast({
                title: 'Notification Preview',
                message: 'Demo alert: 5 days remaining on Professional trial.',
                variant: 'info',
              })
            }
          >
            Trial reminder: 5 days remaining
          </button>
          <button
            type="button"
            className="dropdown__item"
            onClick={() =>
              showToast({
                title: 'Notification Preview',
                message: 'Demo alert: 3 high-risk churn accounts need review.',
                variant: 'warning',
              })
            }
          >
            3 high-risk accounts flagged
          </button>
        </Dropdown>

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
    </header>
  );
}

