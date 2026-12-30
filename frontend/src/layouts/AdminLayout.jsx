import { useState } from 'react';
import {
  Activity,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Mail,
  ReceiptText,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/navigation/Sidebar';
import { DashboardHeader } from '../components/navigation/DashboardHeader';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/admin/invoices', label: 'Invoices', icon: ReceiptText },
  { to: '/admin/churn', label: 'Churn Monitoring', icon: Activity },
  { to: '/admin/retention', label: 'AI Retention', icon: Sparkles },
  { to: '/admin/emails', label: 'Emails', icon: Mail },
  { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES = {
  '/admin': 'Admin Dashboard',
  '/admin/customers': 'Customers',
  '/admin/subscriptions': 'Subscriptions',
  '/admin/invoices': 'Invoices',
  '/admin/churn': 'Churn Monitoring',
  '/admin/retention': 'AI Retention',
  '/admin/emails': 'Email Notifications',
  '/admin/reports': 'Reports & Data Export',
  '/admin/settings': 'Admin Settings',
};

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showToast } = useToast();

  const pageTitle = PAGE_TITLES[location.pathname] || 'Admin Console';

  const handleLogoutConfirm = async () => {
    await logout();
    showToast({
      title: 'Signed Out',
      message: 'Admin session token has been removed from this browser.',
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
        roleLabel="Administrator"
        roleVariant="admin"
        links={ADMIN_LINKS}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={() => setLogoutOpen(true)}
      />

      <div className="dashboard-content">
        <DashboardHeader
          title={pageTitle}
          user={user || { name: 'Administrator', email: '' }}
          onOpenMobileMenu={() => setMobileOpen(true)}
          settingsPath="/admin/settings"
          onLogout={() => setLogoutOpen(true)}
          showGlobalSearch
        />

        <main id="main-content" className="dashboard-main page-enter" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogoutConfirm}
        title="Log out of Admin Console?"
        description="Your stored authentication token will be removed from this browser."
        confirmLabel="Logout"
        variant="danger"
      />
    </div>
  );
}
