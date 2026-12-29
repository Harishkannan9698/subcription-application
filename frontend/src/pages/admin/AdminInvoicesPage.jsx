import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { InvoiceDetailsModal } from '../../components/invoices/InvoiceDetailsModal';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { extractApiError } from '../../services/authService';
import {
  getAdminInvoiceById,
  getAdminInvoices,
  getBillingSummary,
} from '../../services/invoiceService';
import {
  formatCurrency,
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

function formatCollectedByCurrency(byCurrency = []) {
  if (!byCurrency.length) return '$0';
  return byCurrency
    .map((entry) => formatCurrency(entry.totalCollected, entry.currency))
    .join(' · ');
}

export function AdminInvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({
    totalInvoices: 0,
    paidInvoices: 0,
    outstandingInvoices: 0,
    byCurrency: [],
  });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalInvoice, setModalInvoice] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (status !== 'all') params.status = status;
      if (search.trim()) params.search = search.trim();
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const [listPayload, summaryPayload] = await Promise.all([
        getAdminInvoices(params),
        getBillingSummary(),
      ]);

      setInvoices(listPayload?.data?.invoices || []);
      setPagination(
        listPayload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
      setSummary(
        summaryPayload?.data || {
          totalInvoices: 0,
          paidInvoices: 0,
          outstandingInvoices: 0,
          byCurrency: [],
        }
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to load admin invoices.').message);
    } finally {
      setLoading(false);
    }
  }, [page, status, search, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleViewInvoice = async (row) => {
    setModalOpen(true);
    setModalInvoice(null);
    setModalError('');
    setModalLoading(true);
    try {
      const payload = await getAdminInvoiceById(row.id);
      setModalInvoice(payload?.data?.invoice || null);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to load invoice details.').message);
    } finally {
      setModalLoading(false);
    }
  };

  const columns = [
    {
      key: 'invoiceNumber',
      header: 'Invoice Number',
      render: (row) => (
        <span className="font-semibold">
          {row.invoiceNumber || row.stripeInvoiceId}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => row.customer?.name || '—',
    },
    {
      key: 'email',
      header: 'Customer Email',
      render: (row) => row.customer?.email || '—',
    },
    {
      key: 'plan',
      header: 'Plan',
      render: (row) =>
        row.subscription?.planId ? (
          <Badge variant="primary">{formatStatusLabel(row.subscription.planId)}</Badge>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) =>
        formatCurrency(
          row.status === 'paid' ? row.amountPaid : row.amountDue,
          row.currency
        ),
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
      key: 'createdAt',
      header: 'Created Date',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => handleViewInvoice(row)}
        >
          <Eye size={14} aria-hidden="true" />
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="stats-grid">
        <StatCard
          label="Total Invoices"
          value={summary.totalInvoices}
          meta="all MongoDB invoice records"
          icon={<FileText size={18} aria-hidden="true" />}
          iconTone="secondary"
        />
        <StatCard
          label="Paid Invoices"
          value={summary.paidInvoices}
          meta="confirmed by Stripe"
          icon={<CheckCircle2 size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Outstanding Invoices"
          value={summary.outstandingInvoices}
          meta="status: open"
          icon={<Clock size={18} aria-hidden="true" />}
          iconTone="warning"
        />
        <StatCard
          label="Total Collected"
          value={formatCollectedByCurrency(summary.byCurrency)}
          meta={
            summary.byCurrency.length > 1
              ? 'separated by currency'
              : 'sum of amountPaid'
          }
          icon={<DollarSign size={18} aria-hidden="true" />}
          iconTone="primary"
        />
      </div>

      <Card
        title="All Customer Invoices (Read-Only)"
        subtitle="Synchronized from Stripe webhooks. Payment status cannot be edited manually."
        action={
          <Button variant="ghost" size="sm" onClick={loadData}>
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </Button>
        }
      >
        <div className="table-toolbar">
          <SearchBar
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search invoice # or customer email..."
            ariaLabel="Search admin invoices"
          />

          <div className="table-toolbar__filters">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '145px' }}
              value={status}
              aria-label="Filter by invoice status"
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="open">Open</option>
              <option value="draft">Draft</option>
              <option value="void">Void</option>
              <option value="uncollectible">Uncollectible</option>
            </select>

            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={fromDate}
              aria-label="Filter from date"
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
            />

            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={toDate}
              aria-label="Filter to date"
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
            />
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
            <h4 className="empty-state__title">Could not load invoices</h4>
            <p className="empty-state__desc">{error}</p>
            <Button variant="secondary" onClick={loadData}>
              <RefreshCw size={14} aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={invoices}
              emptyTitle="No matching invoices"
              emptyDescription="No Stripe invoices matched your filters yet."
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

      <InvoiceDetailsModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoice={modalInvoice}
        loading={modalLoading}
        error={modalError}
      />
    </div>
  );
}
