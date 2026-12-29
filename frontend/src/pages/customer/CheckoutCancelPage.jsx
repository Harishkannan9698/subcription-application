import { ArrowLeft, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function CheckoutCancelPage() {
  return (
    <Card style={{ maxWidth: '620px', marginInline: 'auto' }}>
      <div className="empty-state" style={{ paddingBlock: '2rem' }}>
        <span
          className="stat-card__icon stat-card__icon--warning"
          style={{ width: '3.25rem', height: '3.25rem' }}
        >
          <XCircle size={26} aria-hidden="true" />
        </span>

        <h2 className="heading-page">Checkout Canceled</h2>
        <p className="empty-state__desc" style={{ maxWidth: '28rem' }}>
          Your Stripe Checkout session was canceled and no subscription was started.
          You can return to pricing anytime when you&apos;re ready.
        </p>

        <div className="row-wrap" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
          <Link to="/pricing">
            <Button variant="primary">
              <ArrowLeft size={15} aria-hidden="true" />
              Return to Pricing
            </Button>
          </Link>
          <Link to="/customer">
            <Button variant="secondary">Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

