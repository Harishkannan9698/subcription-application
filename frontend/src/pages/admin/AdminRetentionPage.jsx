import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Mail,
  RefreshCw,
  Save,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { StatCard } from '../../components/dashboard/StatCard';
import { DataTable } from '../../components/tables/DataTable';
import { Pagination } from '../../components/tables/Pagination';
import { SearchBar } from '../../components/tables/SearchBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks/useToast';
import { extractApiError } from '../../services/authService';
import { getChurnCustomers } from '../../services/churnService';
import { sendRetentionEmail } from '../../services/emailService';
import {
  generateRecommendation,
  getRecommendationById,
  getRecommendations,
  getRetentionSummary,
  updateRecommendation,
} from '../../services/retentionService';
import {
  formatDate,
  formatStatusLabel,
  getStatusVariant,
} from '../../utils/formatters';

const PAGE_SIZE = 10;

function getReviewBadgeVariant(status) {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'edited') return 'secondary';
  return 'warning';
}

export function AdminRetentionPage() {
  const [summary, setSummary] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [eligibleAssessments, setEligibleAssessments] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generatingUserId, setGeneratingUserId] = useState(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [selectedRec, setSelectedRec] = useState(null);
  const [editSubject, setEditSubject] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingReview, setSavingReview] = useState('');
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  const { showToast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: PAGE_SIZE };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (riskFilter !== 'all') params.riskLevel = riskFilter;
      if (search.trim()) params.search = search.trim();

      const [summaryPayload, listPayload, churnPayload] = await Promise.all([
        getRetentionSummary(),
        getRecommendations(params),
        getChurnCustomers({ limit: 20, sortBy: 'riskScore', sortOrder: 'desc' }).catch(
          () => ({ data: { assessments: [] } })
        ),
      ]);

      setSummary(summaryPayload?.data || null);
      setRecommendations(listPayload?.data?.recommendations || []);
      setPagination(
        listPayload?.data?.pagination || {
          page: 1,
          limit: PAGE_SIZE,
          totalItems: 0,
          totalPages: 1,
        }
      );
      setEligibleAssessments(churnPayload?.data?.assessments || []);
    } catch (err) {
      setError(
        extractApiError(err, 'Unable to load AI retention recommendations.').message
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, riskFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (id) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setSelectedRec(null);
    try {
      const payload = await getRecommendationById(id);
      const rec = payload?.data?.recommendation || null;
      setSelectedRec(rec);
      setEditSubject(rec?.subject || '');
      setEditMessage(rec?.generatedMessage || '');
      setEditNotes(rec?.adminNotes || '');
    } catch (err) {
      setDetailError(
        extractApiError(err, 'Failed to load recommendation details.').message
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleGenerate = async (userId, customerName = 'customer') => {
    if (!userId) return;
    setGeneratingUserId(userId);
    try {
      const payload = await generateRecommendation(userId);
      const created = payload?.data?.recommendation;
      showToast({
        title: 'AI Recommendation Generated',
        message: `Draft created for ${customerName}. Review before sending — no email was sent.`,
        variant: 'success',
      });
      await loadData();
      if (created?.id) {
        await openDetail(created.id);
      }
    } catch (err) {
      showToast({
        title: 'Generation Failed',
        message: extractApiError(err, 'Gemini could not generate a recommendation.')
          .message,
        variant: 'error',
      });
    } finally {
      setGeneratingUserId(null);
    }
  };

  const handleReviewUpdate = async (id, nextStatus, includeEdits = false) => {
    setSavingReview(nextStatus);
    try {
      const body = { status: nextStatus };
      if (includeEdits) {
        body.subject = editSubject;
        body.generatedMessage = editMessage;
        body.adminNotes = editNotes;
      }

      const payload = await updateRecommendation(id, body);
      const updated = payload?.data?.recommendation;
      showToast({
        title: `Recommendation ${formatStatusLabel(nextStatus)}`,
        message: 'Saved in MongoDB. No email was sent automatically.',
        variant: nextStatus === 'rejected' ? 'warning' : 'success',
      });
      if (selectedRec && updated && selectedRec.id === updated.id) {
        setSelectedRec(updated);
      }
      await loadData();
    } catch (err) {
      showToast({
        title: 'Update Failed',
        message: extractApiError(err, 'Could not update recommendation.').message,
        variant: 'error',
      });
    } finally {
      setSavingReview('');
    }
  };

  const handleSendApprovedEmail = async () => {
    if (!selectedRec) return;
    setSendingEmail(true);
    try {
      const payload = await sendRetentionEmail(selectedRec.id);
      const updated = payload?.data?.recommendation;
      if (updated) {
        setSelectedRec(updated);
      }
      showToast({
        title: 'Accepted by SMTP Server',
        message:
          'The approved retention email was accepted for delivery (inbox delivery is not guaranteed by SMTP acceptance).',
        variant: 'success',
      });
      await loadData();
    } catch (err) {
      showToast({
        title: 'Email Send Failed',
        message: extractApiError(err, 'Could not send retention email.').message,
        variant: 'error',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopy = async (text) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(text);
      showToast({
        title: 'Message Copied',
        message: 'The current subject/message draft is copied to your clipboard.',
        variant: 'success',
      });
    } catch {
      showToast({
        title: 'Copy Unavailable',
        message: 'Your browser blocked clipboard access. Please copy manually.',
        variant: 'warning',
      });
    }
  };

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
      key: 'riskScore',
      header: 'Risk Score',
      render: (row) => <span className="font-semibold">{row.riskScore} / 95</span>,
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
      key: 'recommendationType',
      header: 'Type',
      render: (row) => (
        <Badge variant="primary">{formatStatusLabel(row.recommendationType)}</Badge>
      ),
    },
    {
      key: 'generatedAt',
      header: 'Generated Date',
      render: (row) => formatDate(row.generatedAt),
    },
    {
      key: 'status',
      header: 'Review Status',
      render: (row) => (
        <Badge variant={getReviewBadgeVariant(row.status)} dot>
          {formatStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="table-actions">
          <Button variant="secondary" size="sm" onClick={() => openDetail(row.id)}>
            <Eye size={14} aria-hidden="true" />
            Review
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={generatingUserId === row.userId}
            onClick={() => handleGenerate(row.userId, row.customer?.name)}
            title="Generate new AI recommendation"
          >
            <RefreshCw size={14} aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <p className="text-sm text-muted">
            Gemini suggests retention strategies from rule-based churn risk assessments.
            All drafts require human admin review — no emails are sent automatically.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={loadData}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div
        className="stats-grid"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}
      >
        <StatCard
          label="Total Recommendations"
          value={summary ? summary.totalRecommendations : '—'}
          meta="stored in MongoDB"
          icon={<Sparkles size={18} aria-hidden="true" />}
          iconTone="primary"
        />
        <StatCard
          label="Pending Review"
          value={summary ? summary.pending : '—'}
          meta="awaiting admin action"
          icon={<Clock size={18} aria-hidden="true" />}
          iconTone="warning"
        />
        <StatCard
          label="Approved"
          value={summary ? summary.approved : '—'}
          meta="ready for manual outreach"
          icon={<CheckCircle2 size={18} aria-hidden="true" />}
          iconTone="success"
        />
        <StatCard
          label="Rejected"
          value={summary ? summary.rejected : '—'}
          meta="declined drafts"
          icon={<XCircle size={18} aria-hidden="true" />}
          iconTone="danger"
        />
        <StatCard
          label="High-Risk Customers"
          value={summary ? summary.highRiskCustomers : '—'}
          meta="from latest ChurnRisk"
          icon={<AlertCircle size={18} aria-hidden="true" />}
          iconTone="danger"
        />
      </div>

      {/* Generate for assessed customer */}
      <Card
        title="Generate New AI Recommendation"
        subtitle="Select an assessed customer to generate a fresh Gemini retention strategy draft."
      >
        {eligibleAssessments.length ? (
          <div className="stack-sm">
            {eligibleAssessments.slice(0, 5).map((item) => (
              <div key={item.id} className="preview-list__item">
                <div>
                  <div className="font-semibold text-sm">
                    {item.customer?.name || 'Customer'}{' '}
                    <span className="text-xs text-muted">({item.customer?.email})</span>
                  </div>
                  <div className="text-xs text-muted">
                    {formatStatusLabel(item.planId)} · Score {item.riskScore}/95 (
                    {item.riskLevel})
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  loading={generatingUserId === item.userId}
                  onClick={() => handleGenerate(item.userId, item.customer?.name)}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  Generate Recommendation
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">
            No churn risk assessments found yet. Run a churn assessment on the Churn
            Monitoring page before generating AI recommendations.
          </p>
        )}
      </Card>

      {/* Recommendations Table */}
      <Card
        title="Retention Recommendation History"
        subtitle="Search, filter, inspect, edit, approve, or reject saved recommendations."
      >
        <div className="table-toolbar">
          <SearchBar
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search customer email or name..."
            ariaLabel="Search recommendations"
          />

          <div className="table-toolbar__filters">
            <select
              className="select"
              style={{ width: 'auto', minWidth: '150px' }}
              value={statusFilter}
              aria-label="Filter by review status"
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="edited">Edited</option>
            </select>

            <select
              className="select"
              style={{ width: 'auto', minWidth: '140px' }}
              value={riskFilter}
              aria-label="Filter by risk level"
              onChange={(event) => {
                setRiskFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Risk Levels</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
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
            <h4 className="empty-state__title">Could not load recommendations</h4>
            <p className="empty-state__desc">{error}</p>
            <Button variant="secondary" onClick={loadData}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={recommendations}
              emptyTitle="No retention recommendations yet"
              emptyDescription="Select an assessed customer above to generate your first Gemini AI draft."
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

      {/* Detailed Review & Edit Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        size="lg"
        title={
          selectedRec
            ? `Retention Draft · ${selectedRec.customer?.name || 'Customer'}`
            : 'Recommendation Details'
        }
        subtitle="Review, edit, approve, or reject. No email is sent automatically."
        footer={
          selectedRec && !detailLoading && !detailError ? (
            <>
              <Button
                variant="secondary"
                onClick={() => handleCopy(editMessage)}
              >
                <Copy size={14} aria-hidden="true" />
                Copy Message
              </Button>
              <Button
                variant="danger"
                loading={savingReview === 'rejected'}
                disabled={Boolean(savingReview && savingReview !== 'rejected')}
                onClick={() => handleReviewUpdate(selectedRec.id, 'rejected', true)}
              >
                <XCircle size={14} aria-hidden="true" />
                Reject
              </Button>
              <Button
                variant="secondary"
                loading={savingReview === 'edited'}
                disabled={Boolean(savingReview && savingReview !== 'edited')}
                onClick={() => handleReviewUpdate(selectedRec.id, 'edited', true)}
              >
                <Save size={14} aria-hidden="true" />
                Save Edits
              </Button>
              <Button
                variant="primary"
                loading={savingReview === 'approved'}
                disabled={Boolean(savingReview && savingReview !== 'approved')}
                onClick={() => handleReviewUpdate(selectedRec.id, 'approved', true)}
              >
                <Check size={14} aria-hidden="true" />
                Approve
              </Button>
              <Button
                variant="outline"
                loading={sendingEmail}
                disabled={
                  selectedRec.status !== 'approved' ||
                  Boolean(selectedRec.emailSent) ||
                  sendingEmail
                }
                title={
                  selectedRec.emailSent
                    ? 'Email already sent'
                    : selectedRec.status !== 'approved'
                      ? 'Approve this recommendation first to send'
                      : 'Send approved email'
                }
                onClick={() => setConfirmSendOpen(true)}
              >
                <Mail size={14} aria-hidden="true" />
                {selectedRec.emailSent ? 'Email Sent' : 'Send Email'}
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setDetailOpen(false)}>
              Close
            </Button>
          )
        }
      >
        {detailLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem' }}>
            <LoadingSpinner size="lg" label="Loading recommendation..." />
          </div>
        ) : detailError ? (
          <p className="text-sm text-muted">{detailError}</p>
        ) : selectedRec ? (
          <div className="stack">
            <div className="invoice-meta-grid">
              <div>
                <div className="text-xs text-muted">Customer Context</div>
                <div className="font-semibold">
                  {selectedRec.customerContext?.customerName ||
                    selectedRec.customer?.name}
                </div>
                <div className="text-xs text-muted">
                  Plan: {selectedRec.customerContext?.subscriptionPlan || '—'} ·{' '}
                  {selectedRec.customerContext?.subscriptionStatus || '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">Churn Risk Snapshot</div>
                <div className="row-wrap" style={{ gap: '0.4rem', marginTop: '0.2rem' }}>
                  <Badge variant={getStatusVariant(selectedRec.riskLevel)} dot>
                    {selectedRec.riskLevel} ({selectedRec.riskScore}/95)
                  </Badge>
                  <Badge variant={getReviewBadgeVariant(selectedRec.status)}>
                    {formatStatusLabel(selectedRec.status)}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">Strategy</div>
                <div className="text-sm">{selectedRec.suggestedStrategy}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Suggested Offer</div>
                <div className="offer-box text-xs">
                  <strong>{formatStatusLabel(selectedRec.suggestedOffer?.type)}:</strong>{' '}
                  {selectedRec.suggestedOffer?.description}
                </div>
              </div>
            </div>

            {selectedRec.reason ? (
              <div className="text-xs text-muted">
                <strong>AI Reason:</strong> {selectedRec.reason}
              </div>
            ) : null}

            <div className="text-xs text-muted">
              <strong>Next Action:</strong> {selectedRec.adminNextAction} · Model:{' '}
              {selectedRec.modelUsed || '—'}
              {selectedRec.emailSent ? (
                <>
                  {' · '}
                  <strong style={{ color: '#86EFAC' }}>
                    SMTP Accepted {formatDate(selectedRec.emailSentAt)}
                  </strong>
                </>
              ) : selectedRec.status !== 'approved' ? (
                <>
                  {' · '}
                  <span>Approval required before sending email.</span>
                </>
              ) : null}
            </div>

            <Input
              id="edit-subject"
              label="Email Subject (Editable)"
              value={editSubject}
              onChange={(event) => setEditSubject(event.target.value)}
            />

            <div className="field">
              <label htmlFor="edit-message" className="field__label">
                Customer Message (Editable)
              </label>
              <textarea
                id="edit-message"
                className="textarea"
                style={{ minHeight: '9rem' }}
                value={editMessage}
                onChange={(event) => setEditMessage(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="edit-notes" className="field__label">
                Admin Notes
              </label>
              <textarea
                id="edit-notes"
                className="textarea"
                style={{ minHeight: '4.5rem' }}
                placeholder="Optional internal review notes..."
                value={editNotes}
                onChange={(event) => setEditNotes(event.target.value)}
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        isOpen={confirmSendOpen}
        onClose={() => setConfirmSendOpen(false)}
        onConfirm={handleSendApprovedEmail}
        title="Send Approved Retention Email?"
        description={
          selectedRec
            ? `Send this approved email to ${selectedRec.customer?.email} (stored on the User record)? Sending cannot be undone.`
            : ''
        }
        confirmLabel="Confirm & Send"
      />
    </div>
  );
}
