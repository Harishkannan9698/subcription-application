import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { RoleBasedRoute } from './components/common/RoleBasedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { CustomerLayout } from './layouts/CustomerLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminChurnPage } from './pages/admin/AdminChurnPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminEmailsPage } from './pages/admin/AdminEmailsPage';
import { AdminInvoicesPage } from './pages/admin/AdminInvoicesPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminRetentionPage } from './pages/admin/AdminRetentionPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminSubscriptionsPage } from './pages/admin/AdminSubscriptionsPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { CheckoutCancelPage } from './pages/customer/CheckoutCancelPage';
import { CheckoutSuccessPage } from './pages/customer/CheckoutSuccessPage';
import { CustomerBillingPage } from './pages/customer/CustomerBillingPage';
import { CustomerOverviewPage } from './pages/customer/CustomerOverviewPage';
import { CustomerProfilePage } from './pages/customer/CustomerProfilePage';
import { CustomerSettingsPage } from './pages/customer/CustomerSettingsPage';
import { CustomerSubscriptionPage } from './pages/customer/CustomerSubscriptionPage';
import { LandingPage } from './pages/public/LandingPage';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { PricingPage } from './pages/public/PricingPage';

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
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
