import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks/useToast';
import { extractApiError } from '../../services/authService';
import {
  getEmailLogById,
  getEmailLogs,
  getEmailSummary,
  retryEmail,
} from '../../services/emailService';
import { formatStatusLabel } from '../../utils/formatters';

const PAGE_SIZE = 10;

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

function getDeliveryBadgeVariant(status) {
  if (status === 'sent') return 'success';
  if (status === 'failed') return 'danger';
  return 'warning';
}

export function AdminEmailsPage() {
  const [summary, setSummary] = useState(null);
  const [emails, setEmails] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });

  const [search, setSearch] = useState('');
  const [emailType, setEmailType] = useState('all');
  const [deliveryStatus, setDeliveryStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryingId, setRetryingId] = useState(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [selectedEmail, setSelectedEmail] = useState(null);

  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (search.trim()) params.search = search.trim();
      if (emailType !== 'all') params.emailType = emailType;
      if (deliveryStatus !== 'all') params.deliveryStatus = deliveryStatus;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const [summaryPayload, listPayload] = await Promise.all([
        getEmailSummary(),
        getEmailLogs(params),
      ]);

      setSummary(summaryPayload?.data || null);
      setEmails(listPayload?.data?.emails || []);
      setPagination(
        listPayload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to load email logs.').message);
    } finally {
      setLoading(false);
    }
  }, [page, search, emailType, deliveryStatus, fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleView = async (id) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setSelectedEmail(null);
    try {
      const payload = await getEmailLogById(id);
      setSelectedEmail(payload?.data?.email || null);
    } catch (err) {
      setDetailError(extractApiError(err, 'Failed to load email log.').message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRetry = async (id) => {
    setRetryingId(id);
    try {
      await retryEmail(id);
      showToast({
        title: 'Retry Accepted by SMTP',
        message: 'The message was accepted for delivery by your SMTP server.',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Retry Failed',
        message: extractApiError(err, 'Could not retry email delivery.').message,
        variant: 'error',
      });
    } finally {
      setRetryingId(null);
    }
  };

  const columns = [
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => row.customer?.name || '—',
    },
    { key: 'recipientEmail', header: 'Recipient' },
    { key: 'subject', header: 'Subject' },
    {
      key: 'emailType',
      header: 'Email Type',
      render: (row) => (
        <Badge variant="primary">{formatStatusLabel(row.emailType)}</Badge>
      ),
    },
    {
      key: 'deliveryStatus',
      header: 'Status',
      render: (row) => (
        <Badge variant={getDeliveryBadgeVariant(row.deliveryStatus)} dot>
          {formatStatusLabel(row.deliveryStatus)}
        </Badge>
      ),
    },
    {
      key: 'sentAt',
      header: 'Sent Date',
      render: (row) => formatDateTime(row.sentAt || row.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="table-actions">
          <Button variant="secondary" size="sm" onClick={() => handleView(row.id)}>
            <Eye size={14} aria-hidden="true" />
            View
          </Button>
          {row.deliveryStatus === 'failed' ? (
            <Button
              variant="ghost"
              size="sm"
              loading={retryingId === row.id}
              onClick={() => handleRetry(row.id)}
              title="Retry failed email"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Retry
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="row-between">
        <p className="text-sm text-muted">
          Status &ldquo;Sent&rdquo; means accepted by your configured SMTP server — not
          guaranteed inbox delivery.
        </p>
        <Button variant="ghost" size="sm" onClick={loadData}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Attempts"
          value={summary ? summary.totalAttempts : '—'}
          meta="all email log records"
          icon={<Mail size={18} aria-hidden="true" />}
          iconTone="secondary"
        />
        <StatCard
          label="SMTP Accepted"
          value={summary ? summary.sent : '—'}
          meta="status: sent"
          icon={<CheckCircle2 size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Failed"
          value={summary ? summary.failed : '—'}
          meta="eligible for manual retry"
          icon={<XCircle size={18} aria-hidden="true" />}
          iconTone="danger"
        />
        <StatCard
          label="Pending"
          value={summary ? summary.pending : '—'}
          meta="queued or sending"
          icon={<Clock size={18} aria-hidden="true" />}
          iconTone="warning"
        />
      </div>

      <Card
        title="Email Delivery History"
        subtitle="Audit log of retention, payment, and subscription emails"
      >
        <div className="table-toolbar">
          <SearchBar
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search recipient email..."
            ariaLabel="Search emails"
          />

          <div className="table-toolbar__filters">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '150px' }}
              value={emailType}
              aria-label="Filter by email type"
              onChange={(event) => {
                setEmailType(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Types</option>
              <option value="retention">Retention</option>
              <option value="payment_failed">Payment Failed</option>
              <option value="payment_success">Payment Success</option>
              <option value="subscription_created">Subscription Created</option>
              <option value="subscription_canceled">Subscription Canceled</option>
              <option value="subscription_renewed">Subscription Renewed</option>
            </select>

            <select
              className="select"
              style={{ width: 'auto', minWidth: '140px' }}
              value={deliveryStatus}
              aria-label="Filter by delivery status"
              onChange={(event) => {
                setDeliveryStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="sent">Sent (SMTP)</option>
              <option value="failed">Failed</option>
              <option value="queued">Queued</option>
              <option value="sending">Sending</option>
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
            <h4 className="empty-state__title">Could not load email logs</h4>
            <p className="empty-state__desc">{error}</p>
            <Button variant="secondary" onClick={loadData}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={emails}
              emptyTitle="No email logs recorded yet"
              emptyDescription="Sent and failed transactional emails will appear here automatically."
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
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        size="lg"
        title={selectedEmail?.subject || 'Email Details'}
        subtitle="Read-only delivery audit record"
        footer={
          <Button variant="secondary" onClick={() => setDetailOpen(false)}>
            Close
          </Button>
        }
      >
        {detailLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <LoadingSpinner size="lg" label="Loading email details..." />
          </div>
        ) : detailError ? (
          <p className="text-sm text-muted">{detailError}</p>
        ) : selectedEmail ? (
          <div className="stack">
            <div className="invoice-meta-grid">
              <div>
                <div className="text-xs text-muted">Recipient</div>
                <div className="font-semibold text-sm">{selectedEmail.recipientEmail}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Status</div>
                <Badge variant={getDeliveryBadgeVariant(selectedEmail.deliveryStatus)} dot>
                  {formatStatusLabel(selectedEmail.deliveryStatus)}
                </Badge>
              </div>
              <div>
                <div className="text-xs text-muted">Type</div>
                <div className="font-semibold">
                  {formatStatusLabel(selectedEmail.emailType)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">Retry Count</div>
                <div className="font-semibold">{selectedEmail.retryCount || 0}</div>
              </div>
              <div>
                <div className="text-xs text-muted">SMTP Message ID</div>
                <div className="text-xs font-semibold" style={{ wordBreak: 'break-all' }}>
                  {selectedEmail.messageId || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">Sent Timestamp</div>
                <div className="font-semibold">
                  {formatDateTime(selectedEmail.sentAt)}
                </div>
              </div>
            </div>

            {selectedEmail.errorMessage ? (
              <div
                className="demo-alert"
                style={{
                  backgroundColor: 'var(--color-danger-soft)',
                  borderColor: 'rgba(239, 68, 68, 0.35)',
                  color: '#FCA5A5',
                }}
              >
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{selectedEmail.errorMessage}</span>
              </div>
            ) : null}

            {selectedEmail.textBody ? (
              <div className="stack-sm">
                <div className="text-xs text-muted font-semibold">PLAIN-TEXT BODY</div>
                <div className="message-preview">{selectedEmail.textBody}</div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

