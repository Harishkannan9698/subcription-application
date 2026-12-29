import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Eye, RefreshCw } from 'lucide-react';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { fetchReportPreview } from '../../services/reportService';
import {
  formatDate,
  formatStatusLabel,
  getInitials,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

export function AdminCustomersPage() {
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
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        ...(planFilter !== 'all' ? { planId: planFilter } : {}),
        ...(statusFilter !== 'all' ? { subscriptionStatus: statusFilter } : {}),
      };
      const payload = await fetchReportPreview('customers', params);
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
          'Unable to load customer accounts from the server.'
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, planFilter, statusFilter]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter(
      (customer) =>
        String(customer.name || '').toLowerCase().includes(query) ||
        String(customer.email || '').toLowerCase().includes(query)
    );
  }, [rows, search]);

  const columns = [
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => (
        <div className="user-cell">
          <span className="avatar">{getInitials(row.name)}</span>
          <div>
            <div className="user-cell__name">{row.name}</div>
            <div className="user-cell__sub">{row.accountStatus}</div>
          </div>
        </div>
      ),
    },
    { key: 'email', header: 'Email' },
    {
      key: 'plan',
      header: 'Plan',
      render: (row) => (
        <Badge variant={row.plan === 'none' ? 'neutral' : 'primary'}>
          {row.plan === 'none' ? 'No Plan' : formatStatusLabel(row.plan)}
        </Badge>
      ),
    },
    {
      key: 'subscriptionStatus',
      header: 'Subscription Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.subscriptionStatus)} dot>
          {row.subscriptionStatus === 'none'
            ? 'No Subscription'
            : formatStatusLabel(row.subscriptionStatus)}
        </Badge>
      ),
    },
    {
      key: 'registrationDate',
      header: 'Joined Date',
      render: (row) => formatDate(row.registrationDate),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSelectedCustomer(row)}
        >
          <Eye size={14} aria-hidden="true" />
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="row-between">
        <p className="text-sm text-muted">
          Inspect live customer accounts and subscription statuses from MongoDB.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={loadCustomers}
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
            <Button variant="secondary" size="sm" onClick={loadCustomers}>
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
            placeholder="Filter current page by name or email..."
            ariaLabel="Filter customers on current page"
          />

          <div className="table-toolbar__filters">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '140px' }}
              value={planFilter}
              aria-label="Filter by plan"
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
              style={{ width: 'auto', minWidth: '160px' }}
              value={statusFilter}
              aria-label="Filter by subscription status"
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
            <LoadingSpinner label="Loading customer accounts..." />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={visibleRows}
              rowKey="email"
              emptyTitle="No customer accounts found"
              emptyDescription="No registered customer accounts match the selected filters."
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

      <Modal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name || 'Customer'}
        subtitle={selectedCustomer?.email || ''}
        footer={
          <Button variant="secondary" onClick={() => setSelectedCustomer(null)}>
            Close
          </Button>
        }
      >
        {selectedCustomer ? (
          <div className="invoice-meta-grid">
            <div>
              <div className="text-xs text-muted">Email</div>
              <div className="font-semibold text-sm">{selectedCustomer.email}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Account Status</div>
              <Badge
                variant={selectedCustomer.accountStatus === 'active' ? 'success' : 'danger'}
                dot
              >
                {formatStatusLabel(selectedCustomer.accountStatus)}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-muted">Plan</div>
              <Badge variant={selectedCustomer.plan === 'none' ? 'neutral' : 'primary'}>
                {selectedCustomer.plan === 'none'
                  ? 'No Plan'
                  : formatStatusLabel(selectedCustomer.plan)}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-muted">Subscription Status</div>
              <Badge variant={getStatusVariant(selectedCustomer.subscriptionStatus)} dot>
                {selectedCustomer.subscriptionStatus === 'none'
                  ? 'No Subscription'
                  : formatStatusLabel(selectedCustomer.subscriptionStatus)}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-muted">Billing Interval</div>
              <div className="font-semibold">
                {selectedCustomer.billingInterval === 'year'
                  ? 'Yearly'
                  : selectedCustomer.billingInterval === 'month'
                    ? 'Monthly'
                    : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Trial Status</div>
              <div className="font-semibold">
                {selectedCustomer.trialStatus === 'trialing' ? 'In Trial' : 'Not Trialing'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Joined Date</div>
              <div className="font-semibold">
                {formatDate(selectedCustomer.registrationDate)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Last Login</div>
              <div className="font-semibold">
                {formatDate(selectedCustomer.lastLoginAt)}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
