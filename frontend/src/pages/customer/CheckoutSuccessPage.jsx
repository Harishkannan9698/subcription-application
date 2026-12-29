import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { fetchMySubscription } from '../../services/subscriptionService';
import { formatDate, getStatusVariant } from '../../utils/formatters';

export function CheckoutSuccessPage() {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkStatus = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await fetchMySubscription();
      setSubscription(payload?.data?.subscription || null);
    } catch {
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const isConfirmed =
    subscription && ['trialing', 'active'].includes(subscription.status);

  return (
    <Card style={{ maxWidth: '620px', marginInline: 'auto' }}>
      <div className="empty-state" style={{ paddingBlock: '2rem' }}>
        {loading ? (
          <LoadingSpinner size="lg" label="Checking subscription status with backend..." />
        ) : (
          <>
            <span
              className={`stat-card__icon stat-card__icon--${
                isConfirmed ? 'success' : 'warning'
              }`}
              style={{ width: '3.25rem', height: '3.25rem' }}
            >
              {isConfirmed ? (
                <CheckCircle2 size={26} aria-hidden="true" />
              ) : (
                <Clock size={26} aria-hidden="true" />
              )}
            </span>

            <h2 className="heading-page">
              {isConfirmed
                ? subscription.status === 'trialing'
                  ? 'Free Trial Confirmed'
                  : 'Subscription Active'
                : 'Processing Subscription'}
            </h2>

            <p className="empty-state__desc" style={{ maxWidth: '30rem' }}>
              {isConfirmed
                ? `Your ${subscription.planId} (${subscription.billingInterval}) subscription has been synchronized from Stripe.`
                : 'Returning from Stripe Checkout does not confirm payment on its own. Our backend is waiting for the verified Stripe webhook event to update your subscription status.'}
            </p>

            {subscription ? (
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <Badge variant={getStatusVariant(subscription.status)} dot>
                  Status: {subscription.status}
                </Badge>
                {subscription.trialEnd ? (
                  <Badge variant="secondary">
                    Trial ends {formatDate(subscription.trialEnd)}
                  </Badge>
                ) : null}
              </div>
            ) : null}

            <div className="row-wrap" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
              <Button variant="secondary" onClick={checkStatus}>
                <RefreshCw size={15} aria-hidden="true" />
                Refresh Status
              </Button>
              <Link to="/customer/subscription">
                <Button variant="primary">Go to My Subscription</Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

