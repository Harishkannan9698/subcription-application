import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { Badge } from '../ui/Badge';
import { checkApiHealth } from '../../services/api';

export function Footer() {
  const [apiState, setApiState] = useState('checking');

  useEffect(() => {
    let active = true;
    checkApiHealth().then((result) => {
      if (active) setApiState(result.status);
    });
    return () => {
      active = false;
    };
  }, []);

  const badgeVariant =
    apiState === 'online'
      ? 'success'
      : apiState === 'degraded'
        ? 'warning'
        : apiState === 'offline'
          ? 'danger'
          : 'neutral';

  const badgeText =
    apiState === 'online'
      ? 'API Online'
      : apiState === 'degraded'
        ? 'API Online · DB Offline'
        : apiState === 'offline'
          ? 'API Offline (UI Demo)'
          : 'Checking API...';

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__grid">
          <div className="stack-sm">
            <BrandLogo />
            <p className="text-sm text-muted">
              AI-powered subscription management platform for simpler billing,
              smarter churn monitoring, and proactive customer retention.
            </p>
            <div>
              <Badge variant={badgeVariant} dot>
                {badgeText}
              </Badge>
            </div>
          </div>

          <div>
            <h4 className="site-footer__title">Product</h4>
            <div className="site-footer__links">
              <Link to="/#features">Features</Link>
              <Link to="/pricing">Pricing</Link>
              <Link to="/customer">Customer Demo</Link>
              <Link to="/admin">Admin Demo</Link>
            </div>
          </div>

          <div>
            <h4 className="site-footer__title">Account</h4>
            <div className="site-footer__links">
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
              <Link to="/forgot-password">Forgot Password</Link>
            </div>
          </div>

          <div>
            <h4 className="site-footer__title">Contact (Placeholder)</h4>
            <div className="site-footer__links">
              <span>hello@subscribebox.example</span>
              <span>Support Hours: Mon–Fri (Demo)</span>
              <span>San Francisco · Remote</span>
            </div>
          </div>
        </div>

        <div className="site-footer__bottom">
          <span>© 2026 SubscribeBox. Step 2 Frontend UI Demo.</span>
          <span>Demo data only — no live payments or AI calls connected.</span>
        </div>
      </div>
    </footer>
  );
}

