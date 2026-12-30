import { useCallback, useEffect, useState } from 'react';
import {
  Activity as ActivityIcon,
  AlertCircle,
  ArrowUpRight,
  Clock,
  CreditCard,
  LogIn,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/dashboard/StatCard';
import { CustomerOnboardingModal } from '../../components/onboarding/CustomerOnboardingModal';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useActivityTracking } from '../../hooks/useActivityTracking';
import { useAuth } from '../../hooks/useAuth';
import {
  getMyActivity,
  getMyActivitySummary,
} from '../../services/activityService';
import { extractApiError } from '../../services/authService';
import { fetchMySubscription } from '../../services/subscriptionService';
import {
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 8;

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function CustomerOverviewPage() {
  const { user, refreshUser } = useAuth();
  useActivityTracking('viewed_dashboard');
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  const [subscription, setSubscription] = useState(null);
  const [summary, setSummary] = useState(null);
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryPayload, activityPayload, subPayload] = await Promise.all([
        getMyActivitySummary(),
        getMyActivity({ page, limit: PAGE_SIZE }),
        fetchMySubscription().catch(() => null),
      ]);

      setSummary(summaryPayload?.data || null);
      setActivities(activityPayload?.data?.activities || []);
      setPagination(
        activityPayload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
      setSubscription(subPayload?.data?.subscription || null);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load customer activity.').message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activityColumns = [
    { key: 'description', header: 'Activity' },
    {
      key: 'feature',
      header: 'Feature',
      render: (row) => (
        <Badge variant="primary">{formatStatusLabel(row.feature)}</Badge>
      ),
    },
    {
      key: 'activityType',
      header: 'Type',
      render: (row) => (
        <Badge variant="neutral">{formatStatusLabel(row.activityType)}</Badge>
      ),
    },
    {
      key: 'timestamp',
      header: 'Date & Time',
      render: (row) => formatDateTime(row.timestamp),
    },
  ];

  const trialDaysLeft =
    subscription?.status === 'trialing' && subscription?.trialEnd
      ? Math.max(
          0,
          Math.ceil(
            (new Date(subscription.trialEnd).getTime() - Date.now()) /
              (24 * 60 * 60 * 1000)
          )
        )
      : null;

  const showOnboarding =
    Boolean(user) &&
    user.role === 'customer' &&
    user.onboardingCompleted === false &&
    !onboardingDismissed;

  return (
    <div className="stack">
      <div className="row-between">
        <p className="text-muted text-sm">
          Welcome back,{' '}
          <strong style={{ color: '#F8FAFC' }}>{user?.name || 'Customer'}</strong>.
          Here is your live workspace activity and subscription summary.
        </p>
        <Button variant="ghost" size="sm" onClick={loadOverview}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {subscription?.status === 'past_due' ? (
        <div className="demo-alert" role="alert" style={{ backgroundColor: 'var(--color-danger-soft)', borderColor: 'rgba(239,68,68,0.35)', color: '#FCA5A5' }}>
          <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div className="row-between" style={{ width: '100%', gap: '0.75rem' }}>
            <span>Payment failed on your subscription. Update your payment method to avoid interruption.</span>
            <Link to="/customer/billing">
              <Button variant="secondary" size="sm">View Billing</Button>
            </Link>
          </div>
        </div>
      ) : trialDaysLeft !== null ? (
        <div className="demo-alert" role="status" style={{ backgroundColor: 'var(--color-primary-soft)', borderColor: 'rgba(139,92,246,0.35)', color: '#DDD6FE' }}>
          <Clock size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div className="row-between" style={{ width: '100%', gap: '0.75rem' }}>
            <span>
              <strong>{trialDaysLeft === 0 ? 'Trial ends today' : `${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} remaining on your free trial`}</strong>
              {subscription.trialEnd ? ` (ends ${formatDate(subscription.trialEnd)}).` : '.'}
            </span>
            <Link to="/customer/subscription">
              <Button variant="secondary" size="sm">Manage Trial</Button>
            </Link>
          </div>
        </div>
      ) : subscription?.cancelAtPeriodEnd ? (
        <div className="demo-alert" role="status" style={{ backgroundColor: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.35)', color: '#FDE68A' }}>
          <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div className="row-between" style={{ width: '100%', gap: '0.75rem' }}>
            <span>Your subscription is scheduled to cancel on {formatDate(subscription.currentPeriodEnd)}.</span>
            <Link to="/customer/subscription">
              <Button variant="secondary" size="sm">Resume Plan</Button>
            </Link>
          </div>
        </div>
      ) : null}

      <div className="stats-grid">
        <StatCard
          label="Total Activities"
          value={summary ? summary.totalActivities : '—'}
          meta={
            summary
              ? `${summary.last7DaysCount} in last 7 days`
              : 'tracked events'
          }
          icon={<ActivityIcon size={18} aria-hidden="true" />}
          iconTone="primary"
        />
        <StatCard
          label="Total Logins"
          value={summary ? summary.totalLogins : '—'}
          meta="successful sign-ins"
          icon={<LogIn size={18} aria-hidden="true" />}
          iconTone="secondary"
        />
        <StatCard
          label="Last Login"
          value={
            summary?.lastLogin
              ? formatDate(summary.lastLogin)
              : user?.lastLoginAt
                ? formatDate(user.lastLoginAt)
                : '—'
          }
          meta="most recent session"
          icon={<Clock size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Current Plan"
          value={subscription ? formatStatusLabel(subscription.planId) : 'None'}
          meta={
            subscription
              ? `Status: ${formatStatusLabel(subscription.status)}`
              : 'No active subscription yet'
          }
          icon={<CreditCard size={18} aria-hidden="true" />}
          iconTone="warning"
        />
      </div>

      <div className="grid-asymmetric">
        <Card
          title="Feature Usage Breakdown"
          subtitle="Real count of tracked feature interactions"
          action={
            <Link to="/customer/subscription">
              <Button variant="secondary" size="sm">
                Manage Plan
                <ArrowUpRight size={14} aria-hidden="true" />
              </Button>
            </Link>
          }
        >
          {loading ? (
            <div className="stack-sm">
              <div className="skeleton" />
              <div className="skeleton" />
              <div className="skeleton" />
            </div>
          ) : error ? (
            <p className="text-sm text-muted">{error}</p>
          ) : summary?.featureBreakdown?.length ? (
            <div className="stack-sm">
              {summary.featureBreakdown.map((item) => (
                <div key={item.feature} className="preview-list__item">
                  <span style={{ textTransform: 'capitalize' }}>
                    {formatStatusLabel(item.feature)}
                  </span>
                  <Badge variant="secondary">{item.count} events</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              No feature usage recorded yet. Explore your subscription or billing
              pages to begin tracking engagement.
            </p>
          )}
        </Card>

        <Card
          title="Subscription Snapshot"
          subtitle="Synchronized from Stripe & MongoDB"
        >
          {subscription ? (
            <div className="stack-sm">
              <div className="row-between">
                <span className="text-sm text-muted">Plan</span>
                <span className="font-semibold" style={{ textTransform: 'capitalize' }}>
                  {subscription.planId} ({subscription.billingInterval})
                </span>
              </div>
              <div className="row-between">
                <span className="text-sm text-muted">Status</span>
                <Badge variant={getStatusVariant(subscription.status)} dot>
                  {formatStatusLabel(subscription.status)}
                </Badge>
              </div>
              <div className="row-between">
                <span className="text-sm text-muted">Next Period End</span>
                <span className="text-sm font-semibold">
                  {formatDate(subscription.currentPeriodEnd)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted" style={{ marginBottom: '1rem' }}>
              No subscription linked to this account yet.
            </p>
          )}

          <div className="row-wrap" style={{ marginTop: '1rem' }}>
            <Link to="/customer/subscription">
              <Button variant="primary" size="sm">
                My Subscription
              </Button>
            </Link>
            <Link to="/customer/billing">
              <Button variant="secondary" size="sm">
                <ReceiptText size={14} aria-hidden="true" />
                Billing &amp; Invoices
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <Card
        title="Activity History"
        subtitle="Newest customer actions first (stored in MongoDB)"
      >
        {loading ? (
          <div className="stack-sm" style={{ paddingBlock: '1rem' }}>
            <div className="skeleton skeleton--tall" />
            <div className="skeleton skeleton--tall" />
            <div className="skeleton skeleton--tall" />
          </div>
        ) : error ? (
          <div className="empty-state">
            <AlertCircle size={24} color="#EF4444" aria-hidden="true" />
            <h4 className="empty-state__title">Could not load activity</h4>
            <p className="empty-state__desc">{error}</p>
            <Button variant="secondary" onClick={loadOverview}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={activityColumns}
              rows={activities}
              emptyTitle="No activity recorded yet"
              emptyDescription="Your logins, page views, and subscription actions will appear here automatically."
            />
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <CustomerOnboardingModal
        isOpen={showOnboarding}
        userName={user?.name}
        onCompleted={async () => {
          setOnboardingDismissed(true);
          await refreshUser();
        }}
      />
    </div>
  );
}
