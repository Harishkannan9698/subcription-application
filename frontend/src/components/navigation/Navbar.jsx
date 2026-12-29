import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { Button } from '../ui/Button';
import { useAuth } from '../../hooks/useAuth';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();
  const dashboardPath = user?.role === 'admin' ? '/admin' : '/customer';

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSectionClick = (hash) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const target = document.querySelector(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <BrandLogo to="/" />

        <nav className="navbar__links" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `navbar__link ${isActive ? 'navbar__link--active' : ''}`
            }
          >
            Home
          </NavLink>
          <a
            href="/#features"
            className="navbar__link"
            onClick={(event) => {
              event.preventDefault();
              handleSectionClick('#features');
            }}
          >
            Features
          </a>
          <NavLink
            to="/pricing"
            className={({ isActive }) =>
              `navbar__link ${isActive ? 'navbar__link--active' : ''}`
            }
          >
            Pricing
          </NavLink>
          <a
            href="/#about"
            className="navbar__link"
            onClick={(event) => {
              event.preventDefault();
              handleSectionClick('#about');
            }}
          >
            About
          </a>
        </nav>

        <div className="navbar__actions">
          {isAuthenticated ? (
            <>
              <Button variant="ghost" onClick={handleLogout}>
                Logout
              </Button>
              <Link to={dashboardPath}>
                <Button variant="primary">Dashboard</Button>
              </Link>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost">Login</Button>
              </Link>
              <Link to="/register">
                <Button variant="primary">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="icon-btn navbar__mobile-toggle"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileOpen ? (
        <div className="mobile-drawer" role="dialog" aria-label="Mobile navigation">
          <Link
            to="/"
            className="mobile-drawer__link"
            onClick={() => setMobileOpen(false)}
          >
            Home
          </Link>
          <a
            href="/#features"
            className="mobile-drawer__link"
            onClick={(event) => {
              event.preventDefault();
              handleSectionClick('#features');
            }}
          >
            Features
          </a>
          <Link
            to="/pricing"
            className="mobile-drawer__link"
            onClick={() => setMobileOpen(false)}
          >
            Pricing
          </Link>
          <a
            href="/#about"
            className="mobile-drawer__link"
            onClick={(event) => {
              event.preventDefault();
              handleSectionClick('#about');
            }}
          >
            About
          </a>

          <div className="mobile-drawer__actions">
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath} onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Dashboard
                  </Button>
                </Link>
                <Button variant="secondary" fullWidth onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="secondary" fullWidth>
                    Login
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}

