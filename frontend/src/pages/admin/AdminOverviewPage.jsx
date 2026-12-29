import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Clock,
  CreditCard,
  DollarSign,
  ReceiptText,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnalyticsStatCard } from '../../components/dashboard/AnalyticsStatCard';
import { ChurnDistributionChart } from '../../components/dashboard/ChurnDistributionChart';
import { CustomerGrowthChart } from '../../components/dashboard/CustomerGrowthChart';
import { DateRangeFilter } from '../../components/dashboard/DateRangeFilter';
import { RevenueChart } from '../../components/dashboard/RevenueChart';
import { SubscriptionChart } from '../../components/dashboard/SubscriptionChart';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAnalytics } from '../../hooks/useAnalytics';
import {
  formatCurrency,
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

function formatRevenueTotals(list = []) {
  if (!list.length) return '$0';
  return list
    .map((entry) => formatCurrency(entry.total, entry.currency))
    .join(' · ');
}

export function AdminOverviewPage() {
  const [filter, setFilter] = useState({ preset: '30d', from: '', to: '' });
  const {
    overview,
    revenue,
    customers,
    subscriptions,
    churn,
    recentActivity,
    loading,
    error,
    refresh,
  } = useAnalytics(filter);

  const churnRateInfo = overview?.churnRate;
  const churnRateDisplay = churnRateInfo
    ? churnRateInfo.hasValidDenominator
      ? `${churnRateInfo.rate}%`
      : 'N/A'
    : '—';

  const churnRateMeta = churnRateInfo
    ? churnRateInfo.hasValidDenominator
      ? `${churnRateInfo.canceledDuringPeriod} canceled / ${churnRateInfo.activeAtPeriodStart} active at start`
      : 'No active subscriptions at period start'
    : 'canceled / active at start × 100';

  const primaryGrowth = overview?.revenueGrowthByCurrency?.[0] || null;
  const revTrendLabel = primaryGrowth?.hasComparison
    ? `${primaryGrowth.percentage >= 0 ? '+' : ''}${primaryGrowth.percentage}%`
    : 'No prior baseline';

  const activityColumns = [
    { key: 'customerName', header: 'Customer Name' },
    { key: 'customerEmail', header: 'Customer Email' },
    {
      key: 'planId',
      header: 'Plan',
      render: (row) => (
        <Badge variant="primary">{formatStatusLabel(row.planId)}</Badge>
      ),
    },
    {
      key: 'billingInterval',
      header: 'Billing Interval',
      render: (row) => (row.billingInterval === 'year' ? 'Yearly' : 'Monthly'),
    },
    {
      key: 'status',
      header: 'Subscription Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {formatStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (row) => formatDate(row.date),
    },
  ];

  return (
    <div className="stack">
      {/* Header + Global Date Filter */}
      <Card compact>
        <div className="stack-sm">
          <div className="row-between">
            <div>
              <h2 className="card__title">Analytics &amp; Revenue Dashboard</h2>
              <p className="text-xs text-muted">
                All statistics calculated on the backend from live MongoDB &amp; Stripe-synchronized records.
              </p>
            </div>
            <div className="row-wrap" style={{ gap: '0.45rem' }}>
              <Link to="/admin/customers">
                <Button variant="ghost" size="sm">Customers</Button>
              </Link>
              <Link to="/admin/subscriptions">
                <Button variant="ghost" size="sm">Subscriptions</Button>
              </Link>
              <Link to="/admin/invoices">
                <Button variant="ghost" size="sm">Invoices</Button>
              </Link>
              <Link to="/admin/churn">
                <Button variant="ghost" size="sm">Churn</Button>
              </Link>
              <Link to="/admin/retention">
                <Button variant="secondary" size="sm">
                  <Sparkles size={13} aria-hidden="true" />
                  AI Retention
                </Button>
              </Link>
            </div>
          </div>

          <DateRangeFilter
            value={filter}
            onChange={setFilter}
            onRefresh={refresh}
            loading={loading}
          />
        </div>
      </Card>

      {error ? (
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
          <span>{error}</span>
        </div>
      ) : null}

      {/* Top 6 KPI Stat Cards */}
      <div
        className="stats-grid"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}
      >
        <AnalyticsStatCard
          label="Monthly Recurring Revenue"
          value={overview ? formatCurrency(overview.mrr, 'usd') : '—'}
          meta="active paid plans (yearly / 12)"
          icon={<DollarSign size={18} aria-hidden="true" />}
          iconTone="primary"
          loading={loading}
        />
        <AnalyticsStatCard
          label="Annual Recurring Revenue"
          value={overview ? formatCurrency(overview.arr, 'usd') : '—'}
          meta="normalized MRR × 12"
          icon={<TrendingUp size={18} aria-hidden="true" />}
          iconTone="success"
          loading={loading}
        />
        <AnalyticsStatCard
          label="Total Customers"
          value={overview ? overview.totalCustomers : '—'}
          meta={
            customers
              ? `${customers.newCustomers} new in period`
              : 'excludes admin accounts'
          }
          icon={<Users size={18} aria-hidden="true" />}
          iconTone="secondary"
          loading={loading}
        />
        <AnalyticsStatCard
          label="Active Subscriptions"
          value={overview ? overview.activeSubscriptions : '—'}
          meta="paid active (trials excluded)"
          icon={<CreditCard size={18} aria-hidden="true" />}
          iconTone="success"
          loading={loading}
        />
        <AnalyticsStatCard
          label="Trial Customers"
          value={overview ? overview.trialCustomers : '—'}
          meta="in 7-day free trial"
          icon={<Clock size={18} aria-hidden="true" />}
          iconTone="warning"
          loading={loading}
        />
        <AnalyticsStatCard
          label="Churn Rate"
          value={churnRateDisplay}
          meta={churnRateMeta}
          icon={<TrendingDown size={18} aria-hidden="true" />}
          iconTone="danger"
          loading={loading}
        />
      </div>

      {/* Paid Revenue Summary Strip */}
      <Card
        title="Collected Invoice Revenue"
        subtitle="Stripe-confirmed paid invoices only (draft, open, void, uncollectible, and failed excluded)"
        action={
          <Badge
            variant={
              primaryGrowth?.hasComparison
                ? primaryGrowth.percentage >= 0
                  ? 'success'
                  : 'danger'
                : 'neutral'
            }
          >
            {revTrendLabel}
          </Badge>
        }
      >
        <div
          className="stats-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}
        >
          <div className="preview-kpi">
            <div className="preview-kpi__label">Total Collected (Selected Period)</div>
            <div className="preview-kpi__val" style={{ fontSize: '1.25rem' }}>
              {revenue ? formatRevenueTotals(revenue.totalCollectedByCurrency) : '—'}
            </div>
          </div>
          <div className="preview-kpi">
            <div className="preview-kpi__label">Previous Equivalent Period</div>
            <div className="preview-kpi__val" style={{ fontSize: '1.25rem' }}>
              {revenue ? formatRevenueTotals(revenue.previousPeriodByCurrency) : '—'}
            </div>
          </div>
          <div className="preview-kpi">
            <div className="preview-kpi__label">Successful Paid Invoices</div>
            <div className="preview-kpi__val" style={{ fontSize: '1.25rem' }}>
              {revenue ? revenue.successfulInvoiceCount : '—'}
            </div>
          </div>
          <div className="preview-kpi">
            <div className="preview-kpi__label">Failed / Open Payments</div>
            <div className="preview-kpi__val" style={{ fontSize: '1.25rem' }}>
              {revenue ? revenue.failedPaymentCount : '—'}
            </div>
          </div>
        </div>
      </Card>

      {/* Revenue & Customer Growth Charts */}
      <div className="grid-asymmetric">
        <Card
          title="Revenue Trend &amp; Plan Breakdown"
          subtitle="Paid Stripe invoices grouped by currency"
          action={
            <Link to="/admin/invoices">
              <Button variant="ghost" size="sm">
                <ReceiptText size={14} aria-hidden="true" />
                Invoices
              </Button>
            </Link>
          }
        >
          {loading ? (
            <div className="skeleton" style={{ height: '190px' }} />
          ) : (
            <RevenueChart
              trend={revenue?.revenueTrend || []}
              revenueByPlan={revenue?.revenueByPlan || []}
            />
          )}
        </Card>

        <Card
          title="Customer Growth"
          subtitle={
            customers
              ? `${customers.activeCustomers} active · ${customers.customersWithoutSubscription} without subscription`
              : 'New customer registrations over time'
          }
        >
          {loading ? (
            <div className="skeleton" style={{ height: '190px' }} />
          ) : (
            <CustomerGrowthChart data={customers?.customerGrowth || []} />
          )}
        </Card>
      </div>

      {/* Subscription & Churn Analytics Charts */}
      <div className="grid-asymmetric">
        <Card
          title="Subscription Analytics"
          subtitle="Status distribution, billing interval split, and new subscriptions"
        >
          {loading ? (
            <div className="skeleton" style={{ height: '190px' }} />
          ) : (
            <SubscriptionChart
              statusDistribution={subscriptions?.statusDistribution || []}
              intervalDistribution={subscriptions?.billingIntervalDistribution || []}
              newSubscriptionTrend={subscriptions?.newSubscriptionTrend || []}
            />
          )}
        </Card>

        <Card
          title="Churn Risk Distribution"
          subtitle="From existing rule-based ChurnRisk assessments"
          action={
            <Link to="/admin/churn">
              <Button variant="secondary" size="sm">
                <Activity size={14} aria-hidden="true" />
                Churn Monitoring
                <ArrowRight size={13} aria-hidden="true" />
              </Button>
            </Link>
          }
        >
          {loading ? (
            <div className="skeleton" style={{ height: '190px' }} />
          ) : (
            <div className="stack">
              <ChurnDistributionChart
                distribution={churn?.riskDistribution}
                averageRiskScore={churn?.averageRiskScore || 0}
              />

              {churn?.recentRiskIncreases?.length ? (
                <div className="stack-sm">
                  <div className="text-xs text-muted font-semibold">
                    RECENT RISK SCORE INCREASES
                  </div>
                  {churn.recentRiskIncreases.slice(0, 4).map((item) => (
                    <div key={item.userId} className="preview-list__item">
                      <div>
                        <div className="text-xs font-semibold">
                          {item.customerName || item.customerEmail || 'Customer'}
                        </div>
                        <div className="text-xs text-muted">
                          {item.previousScore} → {item.currentScore} ({item.riskLevel})
                        </div>
                      </div>
                      <Badge variant="danger">+{item.delta}</Badge>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Subscription Activity Table */}
      <Card
        title="Recent Subscription Activity"
        subtitle="Latest Stripe-synchronized subscription updates"
        action={
          <Link to="/admin/subscriptions">
            <Button variant="ghost" size="sm">
              View All
              <ArrowRight size={14} aria-hidden="true" />
            </Button>
          </Link>
        }
      >
        {loading ? (
          <div className="stack-sm">
            <div className="skeleton skeleton--tall" />
            <div className="skeleton skeleton--tall" />
            <div className="skeleton skeleton--tall" />
          </div>
        ) : (
          <DataTable
            columns={activityColumns}
            rows={recentActivity}
            emptyTitle="No subscription activity yet"
            emptyDescription="Subscriptions synchronized from Stripe will appear here automatically."
          />
        )}
      </Card>
    </div>
  );
}
