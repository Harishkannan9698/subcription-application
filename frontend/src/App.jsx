import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { RoleBasedRoute } from './components/common/RoleBasedRoute';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { CustomerLayout } from './layouts/CustomerLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { LandingPage } from './pages/public/LandingPage';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { PricingPage } from './pages/public/PricingPage';

// Route-level code splitting for Customer & Admin portals (reduces initial bundle size).
const CustomerOverviewPage = lazy(() =>
  import('./pages/customer/CustomerOverviewPage').then((m) => ({ default: m.CustomerOverviewPage }))
);
const CustomerSubscriptionPage = lazy(() =>
  import('./pages/customer/CustomerSubscriptionPage').then((m) => ({ default: m.CustomerSubscriptionPage }))
);
const CheckoutSuccessPage = lazy(() =>
  import('./pages/customer/CheckoutSuccessPage').then((m) => ({ default: m.CheckoutSuccessPage }))
);
const CheckoutCancelPage = lazy(() =>
  import('./pages/customer/CheckoutCancelPage').then((m) => ({ default: m.CheckoutCancelPage }))
);
const CustomerBillingPage = lazy(() =>
  import('./pages/customer/CustomerBillingPage').then((m) => ({ default: m.CustomerBillingPage }))
);
const CustomerProfilePage = lazy(() =>
  import('./pages/customer/CustomerProfilePage').then((m) => ({ default: m.CustomerProfilePage }))
);
const CustomerSettingsPage = lazy(() =>
  import('./pages/customer/CustomerSettingsPage').then((m) => ({ default: m.CustomerSettingsPage }))
);

const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminCustomersPage = lazy(() =>
  import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminSubscriptionsPage = lazy(() =>
  import('./pages/admin/AdminSubscriptionsPage').then((m) => ({ default: m.AdminSubscriptionsPage }))
);
const AdminInvoicesPage = lazy(() =>
  import('./pages/admin/AdminInvoicesPage').then((m) => ({ default: m.AdminInvoicesPage }))
);
const AdminChurnPage = lazy(() =>
  import('./pages/admin/AdminChurnPage').then((m) => ({ default: m.AdminChurnPage }))
);
const AdminRetentionPage = lazy(() =>
  import('./pages/admin/AdminRetentionPage').then((m) => ({ default: m.AdminRetentionPage }))
);
const AdminEmailsPage = lazy(() =>
  import('./pages/admin/AdminEmailsPage').then((m) => ({ default: m.AdminEmailsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/admin/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

function RouteFallback() {
  return (
    <div style={{ padding: '3rem', display: 'flex', justifyContent: 'center' }}>
      <LoadingSpinner label="Loading page..." />
    </div>
  );
}

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollManager />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Marketing & 404 */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/pricing" element={<PricingPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Authentication Routes */}
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              </Route>

              {/* Customer Protected Routes */}
              <Route
                path="/customer"
                element={
                  <ProtectedRoute>
                    <RoleBasedRoute allowedRoles={['customer']}>
                      <CustomerLayout />
                    </RoleBasedRoute>
                  </ProtectedRoute>
                }
              >
                <Route index element={<CustomerOverviewPage />} />
                <Route path="subscription" element={<CustomerSubscriptionPage />} />
                <Route path="subscription/success" element={<CheckoutSuccessPage />} />
                <Route path="subscription/cancel" element={<CheckoutCancelPage />} />
                <Route path="billing" element={<CustomerBillingPage />} />
                <Route path="profile" element={<CustomerProfilePage />} />
                <Route path="settings" element={<CustomerSettingsPage />} />
              </Route>

              {/* Admin Protected Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <RoleBasedRoute allowedRoles={['admin']}>
                      <AdminLayout />
                    </RoleBasedRoute>
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="customers" element={<AdminCustomersPage />} />
                <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
                <Route path="invoices" element={<AdminInvoicesPage />} />
                <Route path="churn" element={<AdminChurnPage />} />
                <Route path="retention" element={<AdminRetentionPage />} />
                <Route path="emails" element={<AdminEmailsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
