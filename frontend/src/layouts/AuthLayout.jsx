import { Outlet } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';

export function AuthLayout() {
  return (
    <div className="auth-shell">
      <header className="auth-header">
        <div className="container row-between">
          <BrandLogo to="/" />
          <span className="demo-banner">Secure JWT Authentication</span>
        </div>
      </header>
      <main className="auth-main page-enter">
        <Outlet />
      </main>
    </div>
  );
}
