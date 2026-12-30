import { useState } from 'react';
import {
  CreditCard,
  LayoutDashboard,
  ReceiptText,
  Settings,
  User,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/navigation/Sidebar';
import { DashboardHeader } from '../components/navigation/DashboardHeader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const CUSTOMER_LINKS = [
  { to: '/customer', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/customer/subscription', label: 'My Subscription', icon: CreditCard },
  { to: '/customer/billing', label: 'Billing & Invoices', icon: ReceiptText },
  { to: '/customer/profile', label: 'Profile', icon: User },
  { to: '/customer/settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES = {
  '/customer': 'Customer Overview',
  '/customer/subscription': 'My Subscription',
  '/customer/subscription/success': 'Checkout Status',
  '/customer/subscription/cancel': 'Checkout Canceled',
  '/customer/billing': 'Billing & Invoices',
  '/customer/profile': 'Profile',
  '/customer/settings': 'Settings',
};

export function CustomerLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showToast } = useToast();

  const pageTitle = PAGE_TITLES[location.pathname] || 'Customer Portal';

  const handleLogoutConfirm = async () => {
    await logout();
    showToast({
      title: 'Signed Out',
      message: 'Your session token has been cleared.',
      variant: 'info',
    });
    navigate('/login', { replace: true });
  };

  return (
    <div className="dashboard-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Sidebar
        roleLabel="Customer"
        roleVariant="customer"
        links={CUSTOMER_LINKS}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={() => setLogoutOpen(true)}
      />

      <div className="dashboard-content">
        <DashboardHeader
          title={pageTitle}
          user={user || { name: 'Customer', email: '' }}
          onOpenMobileMenu={() => setMobileOpen(true)}
          profilePath="/customer/profile"
          settingsPath="/customer/settings"
          onLogout={() => setLogoutOpen(true)}
        />

        <main id="main-content" className="dashboard-main page-enter" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogoutConfirm}
        title="Log out of SubscribeBox?"
        description="Your stored authentication token will be removed from this browser."
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
}
