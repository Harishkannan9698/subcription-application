import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="container not-found">
      <div className="empty-state__icon">
        <Compass size={24} aria-hidden="true" />
      </div>
      <div className="not-found__code heading-gradient">404</div>
      <h1 className="heading-page">Page not found</h1>
      <p className="text-muted" style={{ maxWidth: '28rem' }}>
        The page you are looking for does not exist or may have moved. Use one of
        the links below to return to SubscribeBox.
      </p>
      <div className="row-wrap" style={{ justifyContent: 'center' }}>
        <Link to="/">
          <Button variant="primary">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Home
          </Button>
        </Link>
        <Link to="/customer">
          <Button variant="secondary">Customer Demo</Button>
        </Link>
        <Link to="/admin">
          <Button variant="secondary">Admin Demo</Button>
        </Link>
      </div>
    </div>
  );
}

