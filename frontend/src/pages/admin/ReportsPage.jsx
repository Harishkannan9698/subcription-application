import { useMemo, useState } from 'react';
import {
  Activity,
  CreditCard,
  DollarSign,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ReportCard } from '../../components/reports/ReportCard';
import { ReportExportButton } from '../../components/reports/ReportExportButton';
import { ReportFilters } from '../../components/reports/ReportFilters';
import { ReportPreviewTable } from '../../components/reports/ReportPreviewTable';
import { Card } from '../../components/ui/Card';
import { useReports } from '../../hooks/useReports';

const REPORT_DEFS = [
  {
    key: 'customers',
    title: 'Customer Report',
    description: 'Registered accounts with latest plan, subscription, trial, and last login.',
    icon: Users,
    tone: 'secondary',
  },
  {
    key: 'subscriptions',
    title: 'Subscription Report',
    description: 'Stripe-synchronized subscriptions with periods, trials, and cancellations.',
    icon: CreditCard,
    tone: 'primary',
  },
  {
    key: 'revenue',
    title: 'Revenue Report',
    description: 'Real Stripe invoice records with amounts, currency, status, and paid dates.',
    icon: DollarSign,
    tone: 'success',
  },
  {
    key: 'churn',
    title: 'Churn Report',
    description: 'Latest rule-based ChurnRisk assessments with usage and payment indicators.',
    icon: ShieldAlert,
    tone: 'danger',
  },
  {
    key: 'activity',
    title: 'Activity Report',
    description: 'Customer login and feature usage logs (sensitive metadata excluded).',
    icon: Activity,
    tone: 'warning',
  },
];

const INITIAL_FILTERS = {
  page: 1,
  limit: 10,
  sortOrder: 'desc',
  from: '',
  to: '',
  planId: 'all',
  billingInterval: 'all',
  subscriptionStatus: 'all',
  invoiceStatus: 'all',
  riskLevel: 'all',
  activityType: 'all',
};

export function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState('customers');
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const { rows, columns, pagination, generatedAt, loading, error, refresh } =
    useReports(selectedReport, filters);

  const activeDef =
    REPORT_DEFS.find((def) => def.key === selectedReport) || REPORT_DEFS[0];

  const exportParams = useMemo(() => {
    const params = { sortOrder: filters.sortOrder };
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.planId !== 'all') params.planId = filters.planId;
    if (filters.billingInterval !== 'all') {
      params.billingInterval = filters.billingInterval;
    }
    if (filters.subscriptionStatus !== 'all') {
      params.subscriptionStatus = filters.subscriptionStatus;
    }
    if (filters.invoiceStatus !== 'all') {
      params.invoiceStatus = filters.invoiceStatus;
    }
    if (filters.riskLevel !== 'all') params.riskLevel = filters.riskLevel;
    if (filters.activityType !== 'all') {
      params.activityType = filters.activityType;
    }
    return params;
  }, [filters]);

  const updateFilters = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleSelectReport = (key) => {
    setSelectedReport(key);
    setFilters((prev) => ({ ...prev, page: 1 }));
  };

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h2 className="heading-page">Reports &amp; Data Export</h2>
          <p className="text-sm text-muted">
            Preview and download UTF-8, formula-safe CSV exports directly from real MongoDB records (max 5,000 rows per export).
          </p>
        </div>
        {generatedAt ? (
          <span className="text-xs text-muted">
            Last preview generated: {new Date(generatedAt).toLocaleTimeString()}
          </span>
        ) : null}
      </div>

      {/* Report Selector Cards */}
      <div
        className="stats-grid"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
      >
        {REPORT_DEFS.map((report) => (
          <ReportCard
            key={report.key}
            report={report}
            selected={selectedReport === report.key}
            recordCount={
              selectedReport === report.key && !loading
                ? pagination.totalItems
                : null
            }
            onPreview={handleSelectReport}
            exportParams={selectedReport === report.key ? exportParams : {}}
          />
        ))}
      </div>

      {/* Active Report Filters + Preview Table */}
      <Card
        title={`${activeDef.title} Preview`}
        subtitle={activeDef.description}
        action={
          <ReportExportButton
            reportType={selectedReport}
            params={exportParams}
            label={`Export ${activeDef.title} CSV`}
            variant="primary"
          />
        }
      >
        <div className="stack">
          <ReportFilters
            reportType={selectedReport}
            filters={filters}
            onChange={updateFilters}
            onReset={resetFilters}
          />

          <ReportPreviewTable
            columns={columns}
            rows={rows}
            pagination={pagination}
            loading={loading}
            error={error}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
            onRetry={refresh}
          />
        </div>
      </Card>
    </div>
  );
}

