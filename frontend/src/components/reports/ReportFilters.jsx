import { RotateCcw } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function ReportFilters({ reportType, filters, onChange, onReset }) {
  const showPlan = ['customers', 'subscriptions', 'churn'].includes(reportType);
  const showInterval = ['customers', 'subscriptions'].includes(reportType);
  const showSubStatus = ['customers', 'subscriptions'].includes(reportType);
  const showInvoiceStatus = reportType === 'revenue';
  const showRiskLevel = reportType === 'churn';
  const showActivityType = reportType === 'activity';

  const activeTags = [];
  if (filters.from) activeTags.push(`From: ${filters.from}`);
  if (filters.to) activeTags.push(`To: ${filters.to}`);
  if (showPlan && filters.planId !== 'all') activeTags.push(`Plan: ${filters.planId}`);
  if (showInterval && filters.billingInterval !== 'all') {
    activeTags.push(`Interval: ${filters.billingInterval}`);
  }
  if (showSubStatus && filters.subscriptionStatus !== 'all') {
    activeTags.push(`Sub Status: ${filters.subscriptionStatus}`);
  }
  if (showInvoiceStatus && filters.invoiceStatus !== 'all') {
    activeTags.push(`Invoice: ${filters.invoiceStatus}`);
  }
  if (showRiskLevel && filters.riskLevel !== 'all') {
    activeTags.push(`Risk: ${filters.riskLevel}`);
  }
  if (showActivityType && filters.activityType !== 'all') {
    activeTags.push(`Activity: ${filters.activityType}`);
  }

  return (
    <div className="stack-sm">
      <div className="row-wrap" style={{ gap: '0.65rem' }}>
        <input
          type="date"
          className="input"
          style={{ width: 'auto' }}
          value={filters.from}
          aria-label="Report start date"
          onChange={(e) => onChange({ from: e.target.value, page: 1 })}
        />
        <input
          type="date"
          className="input"
          style={{ width: 'auto' }}
          value={filters.to}
          aria-label="Report end date"
          onChange={(e) => onChange({ to: e.target.value, page: 1 })}
        />

        {showPlan ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '135px' }}
            value={filters.planId}
            aria-label="Filter by plan"
            onChange={(e) => onChange({ planId: e.target.value, page: 1 })}
          >
            <option value="all">All Plans</option>
            <option value="starter">Starter</option>
            <option value="professional">Professional</option>
            <option value="enterprise">Enterprise</option>
          </select>
        ) : null}

        {showInterval ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={filters.billingInterval}
            aria-label="Filter by billing interval"
            onChange={(e) => onChange({ billingInterval: e.target.value, page: 1 })}
          >
            <option value="all">All Intervals</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
        ) : null}

        {showSubStatus ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '150px' }}
            value={filters.subscriptionStatus}
            aria-label="Filter by subscription status"
            onChange={(e) =>
              onChange({ subscriptionStatus: e.target.value, page: 1 })
            }
          >
            <option value="all">All Sub Statuses</option>
            <option value="active">Active</option>
            <option value="trialing">Trialing</option>
            <option value="past_due">Past Due</option>
            <option value="canceled">Canceled</option>
            <option value="incomplete">Incomplete</option>
          </select>
        ) : null}

        {showInvoiceStatus ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '150px' }}
            value={filters.invoiceStatus}
            aria-label="Filter by invoice status"
            onChange={(e) => onChange({ invoiceStatus: e.target.value, page: 1 })}
          >
            <option value="all">All Invoice Statuses</option>
            <option value="paid">Paid</option>
            <option value="open">Open</option>
            <option value="draft">Draft</option>
            <option value="void">Void</option>
            <option value="uncollectible">Uncollectible</option>
          </select>
        ) : null}

        {showRiskLevel ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={filters.riskLevel}
            aria-label="Filter by risk category"
            onChange={(e) => onChange({ riskLevel: e.target.value, page: 1 })}
          >
            <option value="all">All Risk Levels</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        ) : null}

        {showActivityType ? (
          <select
            className="select"
            style={{ width: 'auto', minWidth: '165px' }}
            value={filters.activityType}
            aria-label="Filter by activity type"
            onChange={(e) => onChange({ activityType: e.target.value, page: 1 })}
          >
            <option value="all">All Activity Types</option>
            <option value="login">Login</option>
            <option value="page_view">Page View</option>
            <option value="feature_used">Feature Used</option>
            <option value="subscription_action">Subscription Action</option>
            <option value="invoice_action">Invoice Action</option>
          </select>
        ) : null}

        <select
          className="select"
          style={{ width: 'auto', minWidth: '135px' }}
          value={filters.sortOrder}
          aria-label="Sort order"
          onChange={(e) => onChange({ sortOrder: e.target.value, page: 1 })}
        >
          <option value="desc">Newest / Highest</option>
          <option value="asc">Oldest / Lowest</option>
        </select>

        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset Filters
        </Button>
      </div>

      {activeTags.length ? (
        <div className="row-wrap" style={{ gap: '0.4rem' }}>
          <span className="text-xs text-muted">Active filters:</span>
          {activeTags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

