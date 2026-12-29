import { Box } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', compact = false }) {
  return (
    <Link to={to} className="brand-mark" aria-label="SubscribeBox Home">
      <span className="brand-mark__icon" aria-hidden="true">
        <Box size={18} strokeWidth={2.2} />
      </span>
      {compact ? null : <span>SubscribeBox</span>}
    </Link>
  );
}

