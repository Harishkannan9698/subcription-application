import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Check, Info, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { trackActivity } from '../../services/activityService';
import { extractApiError } from '../../services/authService';
import { createCheckout, fetchPlans } from '../../services/subscriptionService';
import { formatCurrency } from '../../utils/formatters';

export function PricingPage() {
  const [plans, setPlans] = useState([]);
  const [trialDays, setTrialDays] = useState(7);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [yearly, setYearly] = useState(false);
  const [checkoutPlanId, setCheckoutPlanId] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');

  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadPlans = useCallback(async () => {
    setLoadingPlans(true);
    setLoadError('');
    try {
      const payload = await fetchPlans();
      setPlans(payload?.data?.plans || []);
      if (payload?.data?.trialPeriodDays) {
        setTrialDays(payload.data.trialPeriodDays);
      }
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to load subscription plans.');
      setLoadError(parsed.message);
    } finally {
      setLoadingPlans(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleSelectPlan = async (plan) => {
    setCheckoutError('');

    if (!isAuthenticated) {
      showToast({
        title: 'Login Required',
        message: 'Please sign in as a customer to start your 7-day free trial.',
        variant: 'info',
      });
      navigate('/login');
      return;
    }

    if (user?.role !== 'customer') {
      showToast({
        title: 'Customer Account Required',
        message: 'Subscriptions can only be started from a customer account.',
        variant: 'warning',
      });
      return;
    }

    const billingInterval = yearly ? 'year' : 'month';
    setCheckoutPlanId(plan.id);

    trackActivity({
      action: 'selected_plan',
      metadata: { planId: plan.id, billingInterval },
    }).catch(() => {});

    try {
      const payload = await createCheckout({
        planId: plan.id,
        billingInterval,
      });
      const checkoutUrl = payload?.data?.url;

      if (!checkoutUrl) {
        setCheckoutError('Stripe did not return a valid checkout URL.');
        return;
      }

      window.location.assign(checkoutUrl);
    } catch (error) {
      const parsed = extractApiError(
        error,
        'Unable to start Stripe Checkout right now.'
      );
      setCheckoutError(parsed.message);
      showToast({
        title: 'Checkout Unavailable',
        message: parsed.message,
        variant: 'error',
      });
    } finally {
      setCheckoutPlanId(null);
    }
  };

  return (
    <section className="section">
      <div className="container stack" style={{ gap: '2.5rem' }}>
        <div className="section__header" style={{ marginBottom: 0 }}>
          <Badge variant="primary" dot>
            {trialDays}-Day Free Trial · Stripe Test Mode
          </Badge>
          <h1 className="heading-display">Plans built to grow with your business</h1>
          <p className="section__subtitle">
            All plans and prices are served directly from the SubscribeBox backend.
            Start with a {trialDays}-day free trial powered by Stripe Checkout.
          </p>

          <div className="billing-toggle" role="group" aria-label="Billing interval toggle">
            <span
              className={`billing-toggle__option ${
                !yearly ? 'billing-toggle__option--active' : ''
              }`}
            >
              Monthly
            </span>

            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={yearly}
              aria-label="Toggle yearly billing"
              onClick={() => setYearly((prev) => !prev)}
            >
              <span className={`switch__track ${yearly ? 'switch__track--on' : ''}`}>
                <span className="switch__thumb" />
              </span>
            </button>

            <span
              className={`billing-toggle__option ${
                yearly ? 'billing-toggle__option--active' : ''
              }`}
            >
              Yearly
            </span>
            <Badge variant="success">Save 17%</Badge>
          </div>
        </div>

        {checkoutError ? (
          <div
            className="demo-alert"
            role="alert"
            style={{
              backgroundColor: 'var(--color-danger-soft)',
              borderColor: 'rgba(239, 68, 68, 0.35)',
              color: '#FCA5A5',
            }}
          >
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{checkoutError}</span>
          </div>
        ) : null}

        {loadingPlans ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <LoadingSpinner size="lg" label="Loading plans from server..." />
          </div>
        ) : loadError ? (
          <Card>
            <div className="empty-state">
              <AlertCircle size={26} color="#EF4444" aria-hidden="true" />
              <h3 className="empty-state__title">Could not load plans</h3>
              <p className="empty-state__desc">{loadError}</p>
              <Button variant="secondary" onClick={loadPlans}>
                <RefreshCw size={15} aria-hidden="true" />
                Retry
              </Button>
            </div>
          </Card>
        ) : (
          <div className="pricing-grid">
            {plans.map((plan) => {
              const displayPrice = yearly ? plan.yearlyPrice : plan.monthlyPrice;
              const intervalLabel = yearly ? '/year' : '/month';
              const isBusy = checkoutPlanId === plan.id;

              return (
                <Card
                  key={plan.id}
                  highlighted={plan.recommended}
                  interactive={!plan.recommended}
                >
                  <div className="pricing-card">
                    <div className="row-between">
                      <h2 className="card__title">{plan.name}</h2>
                      {plan.badge ? <Badge variant="primary">{plan.badge}</Badge> : null}
                    </div>

                    <p className="text-sm text-muted">{plan.tagline}</p>

                    <div>
                      <div className="pricing-card__price-row">
                        <span className="pricing-card__price">
                          {formatCurrency(displayPrice)}
                        </span>
                        <span className="text-sm text-muted">{intervalLabel}</span>
                      </div>
                      <span className="text-xs" style={{ color: yearly ? '#86EFAC' : 'var(--color-muted)' }}>
                        {yearly
                          ? `Save ${formatCurrency(plan.yearlySavings)}/year vs monthly`
                          : `${trialDays}-day free trial, cancel anytime`}
                      </span>
                    </div>

                    <ul className="pricing-card__features">
                      {plan.features.map((feature) => (
                        <li key={feature} className="pricing-card__feature">
                          <Check
                            size={16}
                            className="pricing-card__check"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <Button
                      variant={plan.recommended ? 'primary' : 'secondary'}
                      fullWidth
                      loading={isBusy}
                      disabled={Boolean(checkoutPlanId && !isBusy)}
                      onClick={() => handleSelectPlan(plan)}
                    >
                      {isBusy ? 'Opening Checkout...' : `Select ${plan.name}`}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <div className="demo-alert">
          <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            Final prices and Stripe Price IDs are resolved exclusively on the backend.
            Subscription status is synchronized via verified Stripe webhooks after checkout.
          </span>
        </div>
      </div>
    </section>
  );
}
