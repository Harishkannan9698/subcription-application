import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks/useToast';
import { useActivityTracking } from '../../hooks/useActivityTracking';
import { extractApiError } from '../../services/authService';
import {
  cancelMySubscription,
  changeMyPlan,
  fetchMySubscription,
  fetchPlans,
  resumeMySubscription,
} from '../../services/subscriptionService';
import {
  formatCurrency,
  formatDate,
  getStatusVariant,
} from '../../utils/formatters';

function formatStatusLabel(status = '') {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export function CustomerSubscriptionPage() {
  useActivityTracking('viewed_subscription');
  const [subscription, setSubscription] = useState(null);
  const [planInfo, setPlanInfo] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [confirmResumeOpen, setConfirmResumeOpen] = useState(false);
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [targetPlanId, setTargetPlanId] = useState('professional');
  const [targetInterval, setTargetInterval] = useState('month');
  const [confirmChangeOpen, setConfirmChangeOpen] = useState(false);

  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [subPayload, plansPayload] = await Promise.all([
        fetchMySubscription(),
        fetchPlans(),
      ]);
      const subData = subPayload?.data?.subscription || null;
      setSubscription(subData);
      setPlanInfo(subPayload?.data?.plan || null);
      setInvoices(subPayload?.data?.invoices || []);
      setPlans(plansPayload?.data?.plans || []);

      if (subData) {
        setTargetPlanId(subData.planId);
        setTargetInterval(subData.billingInterval);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load subscription details.').message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancel = async () => {
    setBusyAction('cancel');
    try {
      await cancelMySubscription();
      showToast({
        title: 'Cancellation Scheduled',
        message: 'Your subscription will remain active until the current period ends.',
        variant: 'warning',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Cancellation Failed',
        message: extractApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction('');
    }
  };

  const handleResume = async () => {
    setBusyAction('resume');
    try {
      await resumeMySubscription();
      showToast({
        title: 'Subscription Resumed',
        message: 'Auto-renewal has been re-enabled in Stripe.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Resume Failed',
        message: extractApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction('');
    }
  };

  const handleChangePlan = async () => {
    setBusyAction('change');
    try {
      await changeMyPlan({
        planId: targetPlanId,
        billingInterval: targetInterval,
      });
      showToast({
        title: 'Plan Updated',
        message: `Subscription updated to ${targetPlanId} (${targetInterval}).`,
        variant: 'success',
      });
      setChangeModalOpen(false);
      await loadData();
    } catch (err) {
      showToast({
        title: 'Plan Change Failed',
        message: extractApiError(err).message,
        variant: 'error',
      });
    } finally {
      setBusyAction('');
    }
  };

  if (loading) {
    return (
      <Card>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <LoadingSpinner size="lg" label="Loading subscription from server..." />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <div className="empty-state">
          <AlertCircle size={26} color="#EF4444" aria-hidden="true" />
          <h3 className="empty-state__title">Could not load subscription</h3>
          <p className="empty-state__desc">{error}</p>
          <Button variant="secondary" onClick={loadData}>
            <RefreshCw size={15} aria-hidden="true" />
            Retry
          </Button>
        </div>
      </Card>
    );
  }

  if (!subscription) {
    return (
      <Card>
        <EmptyState
          title="No active subscription yet"
          description="You haven't started a SubscribeBox plan yet. Choose a plan to begin your 7-day free trial via Stripe Checkout."
          action={
            <Link to="/pricing">
              <Button variant="primary">Explore Plans</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const canManage = ['trialing', 'active'].includes(subscription.status);
  const canCancel =
    ['trialing', 'active', 'past_due'].includes(subscription.status) &&
    !subscription.cancelAtPeriodEnd;
  const canResume = canManage && subscription.cancelAtPeriodEnd;

  const displayPrice = planInfo
    ? subscription.billingInterval === 'year'
      ? planInfo.yearlyPrice
      : planInfo.monthlyPrice
    : null;

  const invoiceColumns = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (row) => row.invoiceNumber || row.stripeInvoiceId,
    },
    {
      key: 'createdAt',
      header: 'Date',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'amountPaid',
      header: 'Amount Paid',
      render: (row) => formatCurrency(row.amountPaid),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {formatStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'links',
      header: 'Stripe Invoice',
      render: (row) => (
        <div className="table-actions">
          {row.hostedInvoiceUrl ? (
            <a
              href={row.hostedInvoiceUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn--secondary btn--sm"
            >
              View
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          ) : (
            <span className="text-xs text-muted">—</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <Card
        title="Current Subscription"
        subtitle={`Stripe ID: ${subscription.stripeSubscriptionId}`}
        action={
          <div className="row-wrap">
            <Badge variant={getStatusVariant(subscription.status)} dot>
              {formatStatusLabel(subscription.status)}
            </Badge>
            <Button variant="ghost" size="sm" onClick={loadData}>
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      >
        <div className="invoice-meta-grid">
          <div>
            <div className="text-xs text-muted">Plan</div>
            <div className="font-semibold" style={{ fontSize: '1.15rem', textTransform: 'capitalize' }}>
              {planInfo?.name || subscription.planId}
            </div>
          </div>

          <div>
            <div className="text-xs text-muted">Configured Price</div>
            <div className="font-semibold" style={{ fontSize: '1.15rem' }}>
              {displayPrice !== null ? (
                <>
                  {formatCurrency(displayPrice)}{' '}
                  <span className="text-sm text-muted font-medium">
                    / {subscription.billingInterval === 'year' ? 'year' : 'month'}
                  </span>
                </>
              ) : (
                '—'
              )}
            </div>
          </div>

          <div>
            <div className="text-xs text-muted">Billing Interval</div>
            <div className="font-semibold">
              {subscription.billingInterval === 'year' ? 'Yearly' : 'Monthly'}
            </div>
          </div>

          <div>
            <div className="text-xs text-muted">Next Billing / Period End</div>
            <div className="font-semibold row-wrap" style={{ gap: '0.4rem' }}>
              <CalendarClock size={15} aria-hidden="true" />
              {subscription.currentPeriodEnd
                ? formatDate(subscription.currentPeriodEnd)
                : 'Not available'}
            </div>
          </div>

          <div>
            <div className="text-xs text-muted">Trial Status</div>
            <div className="font-semibold">
              {subscription.status === 'trialing'
                ? `Trial active · ends ${formatDate(subscription.trialEnd)}`
                : subscription.trialEnd
                  ? `Ended ${formatDate(subscription.trialEnd)}`
                  : 'No active trial'}
            </div>
          </div>

          <div>
            <div className="text-xs text-muted">Cancellation Status</div>
            <div className="font-semibold">
              {subscription.cancelAtPeriodEnd
                ? `Cancels on ${formatDate(subscription.currentPeriodEnd)}`
                : subscription.status === 'canceled'
                  ? `Canceled ${formatDate(subscription.canceledAt)}`
                  : 'Auto-renew enabled'}
            </div>
          </div>
        </div>

        <div className="row-wrap">
          {canManage ? (
            <Button
              variant="primary"
              disabled={Boolean(busyAction)}
              onClick={() => setChangeModalOpen(true)}
            >
              Upgrade / Downgrade Plan
            </Button>
          ) : null}

          {canResume ? (
            <Button
              variant="secondary"
              loading={busyAction === 'resume'}
              disabled={Boolean(busyAction && busyAction !== 'resume')}
              onClick={() => setConfirmResumeOpen(true)}
            >
              Resume Subscription
            </Button>
          ) : null}

          {canCancel ? (
            <Button
              variant="danger"
              loading={busyAction === 'cancel'}
              disabled={Boolean(busyAction && busyAction !== 'cancel')}
              onClick={() => setConfirmCancelOpen(true)}
            >
              Cancel Subscription
            </Button>
          ) : null}

          {subscription.status === 'canceled' ? (
            <Link to="/pricing">
              <Button variant="primary">Choose a New Plan</Button>
            </Link>
          ) : null}
        </div>
      </Card>

      {planInfo?.features?.length ? (
        <Card title={`Included in ${planInfo.name}`} subtitle="Authoritative backend plan features">
          <ul className="pricing-card__features">
            {planInfo.features.map((feature) => (
              <li key={feature} className="pricing-card__feature">
                <Check size={16} className="pricing-card__check" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card
        title="Stripe Invoices"
        subtitle="Synchronized from verified Stripe webhook events (never fake records)"
      >
        <DataTable
          columns={invoiceColumns}
          rows={invoices}
          emptyTitle="No Stripe invoices recorded yet"
          emptyDescription="Invoices appear automatically once Stripe generates and sends them via webhooks."
        />
      </Card>

      {/* Plan Change Selection Modal */}
      <Modal
        isOpen={changeModalOpen}
        onClose={() => setChangeModalOpen(false)}
        title="Change Subscription Plan"
        subtitle="Updates your Stripe subscription directly. Trial changes use no proration; active plans use Stripe prorations."
        footer={
          <>
            <Button variant="secondary" onClick={() => setChangeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={
                targetPlanId === subscription.planId &&
                targetInterval === subscription.billingInterval
              }
              onClick={() => setConfirmChangeOpen(true)}
            >
              Continue
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="field">
            <label htmlFor="target-plan" className="field__label">
              Target Plan
            </label>
            <select
              id="target-plan"
              className="select"
              value={targetPlanId}
              onChange={(event) => setTargetPlanId(event.target.value)}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatCurrency(p.monthlyPrice)}/mo or{' '}
                  {formatCurrency(p.yearlyPrice)}/yr
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="target-interval" className="field__label">
              Billing Interval
            </label>
            <select
              id="target-interval"
              className="select"
              value={targetInterval}
              onChange={(event) => setTargetInterval(event.target.value)}
            >
              <option value="month">Monthly</option>
              <option value="year">Yearly</option>
            </select>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confirmChangeOpen}
        onClose={() => setConfirmChangeOpen(false)}
        onConfirm={handleChangePlan}
        title="Confirm Plan Change?"
        description={`Update your Stripe subscription to ${targetPlanId} (${
          targetInterval === 'year' ? 'yearly' : 'monthly'
        })? ${
          subscription.status === 'trialing'
            ? 'No charge occurs during your free trial.'
            : 'Stripe will calculate prorations automatically.'
        }`}
        confirmLabel="Confirm Plan Change"
      />

      <ConfirmDialog
        isOpen={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Subscription at Period End?"
        description="Your subscription will stay active until the end of the current billing/trial period, then will not renew."
        confirmLabel="Schedule Cancellation"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={confirmResumeOpen}
        onClose={() => setConfirmResumeOpen(false)}
        onConfirm={handleResume}
        title="Resume Subscription?"
        description="Auto-renewal will be restored on your existing Stripe subscription."
        confirmLabel="Resume Subscription"
      />
    </div>
  );
}
