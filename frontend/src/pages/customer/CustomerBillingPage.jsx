import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  DollarSign,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { InvoiceDetailsModal } from '../../components/invoices/InvoiceDetailsModal';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useToast } from '../../hooks/useToast';
import { useActivityTracking } from '../../hooks/useActivityTracking';
import { extractApiError } from '../../services/authService';
import {
  getInvoiceById,
  getInvoicePdf,
  getMyInvoices,
} from '../../services/invoiceService';
import {
  formatCurrency,
  formatDate,
  formatStatusLabel,
  getStatusVariant,
  isSafeHttpsUrl,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

function formatCurrencyTotals(byCurrency, field) {
  if (!byCurrency || byCurrency.length === 0) return '$0';
  return byCurrency
    .map((entry) => formatCurrency(entry[field], entry.currency))
    .join(' · ');
}

export function CustomerBillingPage() {
  useActivityTracking('viewed_billing');
  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState({
    totalInvoices: 0,
    latestBillingDate: null,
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
  const [downloadingId, setDownloadingId] = useState(null);

  const { showToast } = useToast();

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (status !== 'all') params.status = status;
      if (search.trim()) params.search = search.trim();
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const payload = await getMyInvoices(params);
      setInvoices(payload?.data?.invoices || []);
      setPagination(
        payload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
      setSummary(
        payload?.data?.summary || {
          totalInvoices: 0,
          latestBillingDate: null,
          byCurrency: [],
        }
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to load billing history.').message);
    } finally {
      setLoading(false);
    }
  }, [page, status, search, fromDate, toDate]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleViewInvoice = async (row) => {
    setModalOpen(true);
    setModalInvoice(null);
    setModalError('');
    setModalLoading(true);
    try {
      const payload = await getInvoiceById(row.id);
      setModalInvoice(payload?.data?.invoice || null);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to load invoice details.').message);
    } finally {
      setModalLoading(false);
    }
  };

  const handleDownloadPdf = async (invoice) => {
    setDownloadingId(invoice.id);
    try {
      const payload = await getInvoicePdf(invoice.id);
      const pdfUrl = payload?.data?.url;

      if (!isSafeHttpsUrl(pdfUrl)) {
        showToast({
          title: 'PDF Unavailable',
          message: 'A Stripe-hosted PDF is not available for this invoice yet.',
          variant: 'warning',
        });
        return;
      }

      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast({
        title: 'PDF Unavailable',
        message: extractApiError(
          err,
          'A downloadable PDF is not available for this invoice yet.'
        ).message,
        variant: 'warning',
      });
    } finally {
      setDownloadingId(null);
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
      key: 'createdAt',
      header: 'Date',
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'plan',
      header: 'Subscription Plan',
      render: (row) =>
        row.subscription?.planId ? (
          <span style={{ textTransform: 'capitalize' }}>
            {row.subscription.planId}
          </span>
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
      header: 'Payment Status',
      render: (row) => (
        <Badge variant={getStatusVariant(row.status)} dot>
          {formatStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="table-actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleViewInvoice(row)}
          >
            <Eye size={14} aria-hidden="true" />
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={downloadingId === row.id}
            onClick={() => handleDownloadPdf(row)}
            aria-label={`Download PDF for invoice ${row.invoiceNumber || row.stripeInvoiceId}`}
          >
            <Download size={14} aria-hidden="true" />
            PDF
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="stats-grid">
        <StatCard
          label="Total Invoices"
          value={summary.totalInvoices}
          meta="synchronized from Stripe"
          icon={<FileText size={18} aria-hidden="true" />}
          iconTone="secondary"
        />
        <StatCard
          label="Total Amount Paid"
          value={formatCurrencyTotals(summary.byCurrency, 'totalPaid')}
          meta={
            summary.byCurrency.length > 1
              ? 'grouped by currency'
              : 'verified Stripe payments'
          }
          icon={<DollarSign size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Outstanding Amount"
          value={formatCurrencyTotals(summary.byCurrency, 'totalOutstanding')}
          meta="open invoices due"
          icon={<Wallet size={18} aria-hidden="true" />}
          iconTone="warning"
        />
        <StatCard
          label="Latest Billing Date"
          value={summary.latestBillingDate ? formatDate(summary.latestBillingDate) : '—'}
          meta="most recent invoice"
          icon={<CalendarClock size={18} aria-hidden="true" />}
          iconTone="primary"
        />
      </div>

      <Card
        title="Billing &amp; Invoice History"
        subtitle="Real invoices synchronized from Stripe webhook events"
        action={
          <Button variant="ghost" size="sm" onClick={loadInvoices}>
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
            placeholder="Search invoice number..."
            ariaLabel="Search invoices"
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
            <Button variant="secondary" onClick={loadInvoices}>
              <RefreshCw size={14} aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={invoices}
              emptyTitle="No invoices yet"
              emptyDescription="Your Stripe invoices will appear here automatically once generated and synced via webhooks."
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
        onDownloadPdf={handleDownloadPdf}
        downloading={Boolean(modalInvoice && downloadingId === modalInvoice.id)}
      />
    </div>
  );
}
