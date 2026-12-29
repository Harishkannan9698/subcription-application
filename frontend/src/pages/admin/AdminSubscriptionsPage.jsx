import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { fetchReportPreview } from '../../services/reportService';
import {
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

export function AdminSubscriptionsPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        ...(planFilter !== 'all' ? { planId: planFilter } : {}),
        ...(statusFilter !== 'all' ? { subscriptionStatus: statusFilter } : {}),
      };
      const payload = await fetchReportPreview('subscriptions', params);
      setRows(payload?.data?.rows || []);
      setPagination(
        payload?.data?.pagination || {
          page,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          'Unable to load subscription records from the server.'
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, planFilter, statusFilter]);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter(
      (sub) =>
        String(sub.customerName || '').toLowerCase().includes(query) ||
        String(sub.customerEmail || '').toLowerCase().includes(query) ||
        String(sub.subscriptionId || '').toLowerCase().includes(query)
    );
  }, [rows, search]);

  const columns = [
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => (
        <div>
          <div className="font-semibold text-sm">{row.customerName}</div>
          <div className="text-xs text-muted">{row.customerEmail}</div>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'Plan',
      render: (row) => <Badge variant="primary">{formatStatusLabel(row.plan)}</Badge>,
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
      key: 'startDate',
      header: 'Start Date',
      render: (row) => formatDate(row.startDate),
    },
    {
      key: 'currentPeriodEnd',
      header: 'Current Period End',
      render: (row) => formatDate(row.currentPeriodEnd),
    },
  ];

  return (
    <div className="stack">
      <div className="row-between">
        <p className="text-sm text-muted">
          Track live active, trialing, past-due, and canceled Stripe-synchronized subscriptions.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={loadSubscriptions}
          disabled={loading}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {error ? (
        <Card compact>
          <div className="row-between" style={{ color: '#FCA5A5' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={16} aria-hidden="true" />
              {error}
            </span>
            <Button variant="secondary" size="sm" onClick={loadSubscriptions}>
              Retry
            </Button>
          </div>
        </Card>
      ) : null}

      <Card>
        <div className="table-toolbar">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Filter current page by customer or ID..."
            ariaLabel="Filter subscriptions on current page"
          />

          <div className="table-toolbar__filters">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '140px' }}
              value={planFilter}
              aria-label="Filter subscriptions by plan"
              onChange={(event) => {
                setPlanFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Plans</option>
              <option value="starter">Starter</option>
              <option value="professional">Professional</option>
              <option value="enterprise">Enterprise</option>
            </select>

            <select
              className="select"
              style={{ width: 'auto', minWidth: '150px' }}
              value={statusFilter}
              aria-label="Filter subscriptions by status"
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="trialing">Trialing</option>
              <option value="past_due">Past Due</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '2.5rem', display: 'flex', justifyContent: 'center' }}>
            <LoadingSpinner label="Loading subscriptions..." />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={visibleRows}
              rowKey="subscriptionId"
              emptyTitle="No subscriptions found"
              emptyDescription="No Stripe-synchronized subscriptions match the selected filters."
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
    </div>
  );
}
