import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';

export function Sidebar({
  roleLabel,
  roleVariant = 'customer',
  links = [],
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) {
  return (
    <>
      {mobileOpen ? (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={[
          'sidebar',
          collapsed ? 'sidebar--collapsed' : '',
          mobileOpen ? 'sidebar--mobile-open' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={`${roleLabel} navigation`}
      >
        <div className="sidebar__top">
          <BrandLogo to="/" compact={collapsed && !mobileOpen} />

          {mobileOpen ? (
            <button
              type="button"
              className="icon-btn"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <X size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </button>
          )}
        </div>

        {!collapsed || mobileOpen ? (
          <div className={`sidebar__role sidebar__role--${roleVariant}`}>
            {roleLabel}
          </div>
        ) : null}

        <nav className="sidebar__nav">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed && !mobileOpen ? item.label : undefined}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
                }
              >
                <Icon size={18} aria-hidden="true" />
                {!collapsed || mobileOpen ? <span>{item.label}</span> : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          <button
            type="button"
            className="sidebar__link"
            onClick={onLogout}
            title={collapsed && !mobileOpen ? 'Logout' : undefined}
          >
            <LogOut size={18} aria-hidden="true" />
            {!collapsed || mobileOpen ? <span>Logout</span> : null}
          </button>
        </div>
      </aside>
    </>
  );
}

