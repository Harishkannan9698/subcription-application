import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { useToast } from '../../hooks/useToast';
import { extractApiError } from '../../services/authService';
import {
  getChurnCustomerDetails,
  getChurnCustomers,
  getChurnSummary,
  runChurnAssessment,
} from '../../services/churnService';
import {
  formatCurrency,
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

function formatDateTime(value) {
  if (!value) return 'Never';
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

function getDataBadgeVariant(status) {
  if (status === 'AVAILABLE') return 'success';
  if (status === 'INSUFFICIENT') return 'warning';
  return 'danger';
}

export function AdminChurnPage() {
  const [summary, setSummary] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });

  const [riskLevel, setRiskLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('riskScore');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const { showToast } = useToast();

  const loadChurnData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE, sortBy, sortOrder: 'desc' };
      if (riskLevel !== 'all') params.riskLevel = riskLevel;
      if (search.trim()) params.search = search.trim();

      const [summaryPayload, listPayload] = await Promise.all([
        getChurnSummary(),
        getChurnCustomers(params),
      ]);

      setSummary(summaryPayload?.data || null);
      const list = listPayload?.data?.assessments || [];
      setAssessments(list);
      setPagination(
        listPayload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to load churn risk assessments.').message);
    } finally {
      setLoading(false);
    }
  }, [page, riskLevel, search, sortBy]);

  useEffect(() => {
    loadChurnData();
  }, [loadChurnData]);

  const handleInspect = async (userId) => {
    if (!userId) return;
    setSelectedUserId(userId);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const payload = await getChurnCustomerDetails(userId);
      setDetail(payload?.data || null);
    } catch (err) {
      setDetailError(
        extractApiError(err, 'Could not load customer churn details.').message
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRunAssessment = async () => {
    setRunning(true);
    try {
      const payload = await runChurnAssessment();
      const s = payload?.data;
      showToast({
        title: 'Assessment Completed',
        message: s
          ? `Processed ${s.processed} eligible customer(s): ${s.succeeded} succeeded, ${s.failed} failed.`
          : 'Churn risk scores refreshed.',
        variant: 'success',
      });
      await loadChurnData();
      if (selectedUserId) {
        await handleInspect(selectedUserId);
      }
    } catch (err) {
      showToast({
        title: 'Assessment Failed',
        message: extractApiError(err, 'Could not run churn assessment.').message,
        variant: 'error',
      });
    } finally {
      setRunning(false);
    }
  };

  const totalDist = Math.max(
    (summary?.lowRisk || 0) + (summary?.mediumRisk || 0) + (summary?.highRisk || 0),
    1
  );

  const columns = [
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => (
        <span className="font-semibold">{row.customer?.name || '—'}</span>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => row.customer?.email || '—',
    },
    {
      key: 'planId',
      header: 'Subscription Plan',
      render: (row) => (
        <span style={{ textTransform: 'capitalize' }}>{row.planId || '—'}</span>
      ),
    },
    {
      key: 'riskScore',
      header: 'Risk Score',
      render: (row) => (
        <div className="risk-score">
          <span className="font-semibold text-sm">{row.riskScore}</span>
          <div className="risk-score__track" aria-hidden="true">
            <div
              className={`risk-score__fill risk-score__fill--${String(
                row.riskLevel
              ).toLowerCase()}`}
              style={{ width: `${Math.round((row.riskScore / 95) * 100)}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'riskLevel',
      header: 'Risk Level',
      render: (row) => (
        <Badge variant={getStatusVariant(row.riskLevel)} dot>
          {row.riskLevel}
        </Badge>
      ),
    },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      render: (row) => (row.lastLoginAt ? formatDate(row.lastLoginAt) : 'Missing'),
    },
    {
      key: 'triggeredRules',
      header: 'Triggered Reasons',
      render: (row) =>
        row.triggeredRules?.length ? (
          <div className="row-wrap" style={{ gap: '0.3rem' }}>
            {row.triggeredRules.map((rule) => (
              <Badge key={rule} variant="neutral">
                {formatStatusLabel(rule)}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-muted">None triggered</span>
        ),
    },
    {
      key: 'assessmentDate',
      header: 'Last Assessment',
      render: (row) => formatDateTime(row.assessmentDate),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <Button
          variant={selectedUserId === row.userId ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => handleInspect(row.userId)}
        >
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <p className="text-sm text-muted">
            Rule-based churn risk indicator (score 0–95) — not a guaranteed prediction
            of cancellation.
          </p>
          <p className="text-xs text-subtle">
            Last successful assessment:{' '}
            {formatDateTime(summary?.lastAssessmentDate)} · Schedule:{' '}
            {summary?.jobStatus?.schedule || '0 2 * * *'} (
            {summary?.jobStatus?.timezone || 'UTC'})
          </p>
        </div>

        <div className="row-wrap">
          <Button variant="ghost" size="sm" onClick={loadChurnData}>
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={running}
            onClick={handleRunAssessment}
          >
            <Play size={14} aria-hidden="true" />
            Run Assessment
          </Button>
        </div>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <StatCard
          label="Total Eligible Customers"
          value={summary ? summary.totalEligibleCustomers : '—'}
          meta="trialing, active, past_due"
          icon={<Activity size={18} aria-hidden="true" />}
          iconTone="secondary"
        />
        <StatCard
          label="Low-Risk (0–29)"
          value={summary ? summary.lowRisk : '—'}
          meta="healthy or insufficient data"
          icon={<CheckCircle2 size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Medium-Risk (30–59)"
          value={summary ? summary.mediumRisk : '—'}
          meta="monitor closely"
          icon={<AlertTriangle size={18} aria-hidden="true" />}
          iconTone="warning"
        />
        <StatCard
          label="High-Risk (60–95)"
          value={summary ? summary.highRisk : '—'}
          meta="priority follow-up"
          icon={<ShieldAlert size={18} aria-hidden="true" />}
          iconTone="danger"
        />
        <StatCard
          label="Requiring Attention"
          value={summary ? summary.requiringAttention : '—'}
          meta="high-risk accounts"
          icon={<AlertCircle size={18} aria-hidden="true" />}
          iconTone="danger"
        />
      </div>

      {/* Distribution Chart */}
      <Card
        title="Churn Risk Distribution"
        subtitle="Real MongoDB breakdown of latest assessments (LOW / MEDIUM / HIGH)"
      >
        <div className="bar-chart" style={{ height: '140px' }}>
          {[
            { label: 'LOW (0–29)', count: summary?.lowRisk || 0, color: '#22C55E' },
            { label: 'MEDIUM (30–59)', count: summary?.mediumRisk || 0, color: '#F59E0B' },
            { label: 'HIGH (60–95)', count: summary?.highRisk || 0, color: '#EF4444' },
          ].map((bucket) => (
            <div key={bucket.label} className="bar-chart__group">
              <div className="bar-chart__bars">
                <div
                  className="bar-chart__bar"
                  style={{
                    width: '48px',
                    height: `${Math.round((bucket.count / totalDist) * 100)}%`,
                    backgroundColor: bucket.color,
                  }}
                  title={`${bucket.label}: ${bucket.count}`}
                />
              </div>
              <span className="bar-chart__label">
                {bucket.label} ({bucket.count})
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid-asymmetric">
        <Card
          title="Customer Risk Table"
          subtitle="Click Inspect on any row to review rule breakdowns and data quality."
        >
          <div className="table-toolbar">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              ariaLabel="Search churn customers"
            />
            <div className="table-toolbar__filters">
              <select
                className="select"
                style={{ width: 'auto', minWidth: '140px' }}
                value={riskLevel}
                aria-label="Filter by risk level"
                onChange={(event) => {
                  setRiskLevel(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Risk Levels</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              <select
                className="select"
                style={{ width: 'auto', minWidth: '165px' }}
                value={sortBy}
                aria-label="Sort assessments"
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="riskScore">Sort: Risk Score</option>
                <option value="assessmentDate">Sort: Assessment Date</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="stack-sm" style={{ paddingBlock: '1rem' }}>
              <div className="skeleton skeleton--tall" />
              <div className="skeleton skeleton--tall" />
              <div className="skeleton skeleton--tall" />
            </div>
          ) : error ? (
            <div className="empty-state">
              <AlertCircle size={24} color="#EF4444" aria-hidden="true" />
              <h4 className="empty-state__title">Could not load churn data</h4>
              <p className="empty-state__desc">{error}</p>
              <Button variant="secondary" onClick={loadChurnData}>
                Retry
              </Button>
            </div>
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={assessments}
                emptyTitle="No churn assessments yet"
                emptyDescription="Click Run Assessment once eligible customers have subscriptions in MongoDB."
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

        {/* Customer Detail Panel */}
        <Card
          title="Customer Risk Detail"
          subtitle="Rule-based churn risk indicator (not guaranteed cancellation)"
        >
          {detailLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
              <LoadingSpinner size="lg" label="Loading customer risk details..." />
            </div>
          ) : detailError ? (
            <p className="text-sm text-muted">{detailError}</p>
          ) : detail?.latestAssessment ? (
            <div className="stack">
              <div className="row-between">
                <div>
                  <div className="font-semibold">{detail.customer.name}</div>
                  <div className="text-xs text-muted">{detail.customer.email}</div>
                </div>
                <Badge variant={getStatusVariant(detail.latestAssessment.riskLevel)} dot>
                  {detail.latestAssessment.riskLevel}
                </Badge>
              </div>

              <div className="row-between">
                <div>
                  <div className="text-xs text-muted">Overall Risk Score</div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1.15 }}>
                    {detail.latestAssessment.riskScore}
                    <span className="text-sm text-muted font-medium"> / 95</span>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="text-xs text-muted">Subscription</div>
                  <Badge variant="primary">
                    {detail.subscription?.planId || '—'} ·{' '}
                    {detail.subscription?.status || '—'}
                  </Badge>
                </div>
              </div>

              <div className="stack-sm">
                <div className="text-xs text-muted font-semibold">DATA QUALITY</div>
                <div className="row-wrap" style={{ gap: '0.4rem' }}>
                  <Badge variant={getDataBadgeVariant(detail.latestAssessment.dataQuality.loginData)}>
                    Login: {detail.latestAssessment.dataQuality.loginData}
                  </Badge>
                  <Badge variant={getDataBadgeVariant(detail.latestAssessment.dataQuality.usageData)}>
                    Usage: {detail.latestAssessment.dataQuality.usageData}
                  </Badge>
                  <Badge variant={getDataBadgeVariant(detail.latestAssessment.dataQuality.paymentData)}>
                    Payment: {detail.latestAssessment.dataQuality.paymentData}
                  </Badge>
                </div>
              </div>

              <div className="stack-sm">
                <div className="text-xs text-muted font-semibold">SCORING FACTORS</div>
                {[
                  { label: 'Login Rule (+30 max)', factor: detail.latestAssessment.loginRisk },
                  { label: 'Usage Rule (+25 max)', factor: detail.latestAssessment.usageRisk },
                  { label: 'Payment Rule (+40 max)', factor: detail.latestAssessment.paymentRisk },
                ].map(({ label, factor }) => (
                  <div key={label} className="preview-list__item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                    <div className="row-between" style={{ width: '100%' }}>
                      <span className="font-semibold text-xs">{label}</span>
                      <Badge variant={factor.triggered ? 'danger' : 'success'}>
                        +{factor.points} pts
                      </Badge>
                    </div>
                    <span className="text-xs text-muted">{factor.reason}</span>
                  </div>
                ))}
              </div>

              <div className="preview-kpis">
                <div className="preview-kpi">
                  <div className="preview-kpi__label">Prev 7d Usage</div>
                  <div className="preview-kpi__val">
                    {detail.latestAssessment.previousUsageCount}
                  </div>
                </div>
                <div className="preview-kpi">
                  <div className="preview-kpi__label">Recent 7d Usage</div>
                  <div className="preview-kpi__val">
                    {detail.latestAssessment.recentUsageCount}
                  </div>
                </div>
                <div className="preview-kpi">
                  <div className="preview-kpi__label">Failed Invoices</div>
                  <div className="preview-kpi__val">
                    {detail.latestAssessment.unresolvedFailedInvoices}
                  </div>
                </div>
              </div>

              {detail.failedInvoices?.length ? (
                <div className="stack-sm">
                  <div className="text-xs text-muted font-semibold">
                    UNRESOLVED FAILED / OPEN INVOICES
                  </div>
                  {detail.failedInvoices.map((inv) => (
                    <div key={inv.invoiceNumber} className="preview-list__item">
                      <span>{inv.invoiceNumber}</span>
                      <span>
                        {formatCurrency(inv.amountDue, inv.currency)} · {inv.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="text-xs text-muted">
                Latest assessment: {formatDateTime(detail.latestAssessment.assessmentDate)} ·{' '}
                History snapshots: {detail.history?.length || 0}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">
              Select a customer row and click <strong>Inspect</strong> to view rule
              scoring explanations, activity comparisons, payment failure context, and
              data quality indicators.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
