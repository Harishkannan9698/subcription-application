import { Box } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BasicHeader() {
  return (
    <header className="basic-header">
      <div className="container basic-header__inner">
        <Link to="/" className="brand-mark" aria-label="SubscribeBox Home">
          <span className="brand-mark__icon" aria-hidden="true">
            <Box size={18} strokeWidth={2.2} />
          </span>
          <span>SubscribeBox</span>
        </Link>

        <span className="brand-badge">Foundation · Step 1</span>
      </div>
    </header>
  );
}

