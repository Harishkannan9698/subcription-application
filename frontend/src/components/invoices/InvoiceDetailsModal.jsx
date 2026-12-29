import { AlertCircle, Download, ExternalLink } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { Modal } from '../ui/Modal';
import {
  formatCurrency,
  formatDate,
  formatStatusLabel,
  getStatusVariant,
  isSafeHttpsUrl,
} from '../../utils/formatters';

export function InvoiceDetailsModal({
  isOpen,
  onClose,
  invoice,
  loading = false,
  error = '',
  onDownloadPdf = null,
  downloading = false,
}) {
  const hasHostedUrl = isSafeHttpsUrl(invoice?.hostedInvoiceUrl);
  const hasPdfUrl = isSafeHttpsUrl(invoice?.invoicePdfUrl);
  const planName = invoice?.subscription?.planId
    ? `${invoice.subscription.planId} (${invoice.subscription.billingInterval === 'year' ? 'Yearly' : 'Monthly'})`
    : 'Not linked';

  const billingPeriod =
    invoice?.periodStart || invoice?.periodEnd
      ? `${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}`
      : 'Not available';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={
        invoice
          ? `Invoice ${invoice.invoiceNumber || invoice.stripeInvoiceId}`
          : 'Invoice Details'
      }
      subtitle="Synchronized from Stripe webhook data"
      footer={
        invoice && !loading && !error ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {hasHostedUrl ? (
              <a
                href={invoice.hostedInvoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--outline"
              >
                View Invoice
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ) : null}
            <Button
              variant="primary"
              loading={downloading}
              disabled={!hasPdfUrl && !onDownloadPdf}
              onClick={() => {
                if (onDownloadPdf) {
                  onDownloadPdf(invoice);
                } else if (hasPdfUrl) {
                  window.open(invoice.invoicePdfUrl, '_blank', 'noopener,noreferrer');
                }
              }}
            >
              <Download size={15} aria-hidden="true" />
              Download PDF
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '2.5rem' }}>
          <LoadingSpinner size="lg" label="Loading invoice details..." />
        </div>
      ) : error ? (
        <div className="empty-state" style={{ paddingBlock: '1.5rem' }}>
          <AlertCircle size={24} color="#EF4444" aria-hidden="true" />
          <h4 className="empty-state__title">Could not load invoice</h4>
          <p className="empty-state__desc">{error}</p>
        </div>
      ) : invoice ? (
        <div className="stack">
          <div className="invoice-meta-grid">
            <div>
              <div className="text-xs text-muted">Invoice Number</div>
              <div className="font-semibold">
                {invoice.invoiceNumber || 'Not assigned yet'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Payment Status</div>
              <div style={{ marginTop: '0.2rem' }}>
                <Badge variant={getStatusVariant(invoice.status)} dot>
                  {formatStatusLabel(invoice.status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Customer Name</div>
              <div className="font-semibold">
                {invoice.customer?.name || 'Not available'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Customer Email</div>
              <div className="font-semibold text-sm">
                {invoice.customer?.email || 'Not available'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Subscription Plan</div>
              <div className="font-semibold" style={{ textTransform: 'capitalize' }}>
                {planName}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Created Date</div>
              <div className="font-semibold">{formatDate(invoice.createdAt)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Billing Period</div>
              <div className="font-semibold text-sm">{billingPeriod}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Payment Date</div>
              <div className="font-semibold">
                {invoice.paidAt ? formatDate(invoice.paidAt) : 'Not paid'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Amount Due</div>
              <div className="font-semibold">
                {formatCurrency(invoice.amountDue, invoice.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Amount Paid</div>
              <div className="font-semibold">
                {formatCurrency(invoice.amountPaid, invoice.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Currency</div>
              <div className="font-semibold" style={{ textTransform: 'uppercase' }}>
                {invoice.currency || 'USD'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Billing Reason</div>
              <div className="font-semibold text-sm">
                {invoice.billingReason
                  ? formatStatusLabel(invoice.billingReason)
                  : 'Not available'}
              </div>
            </div>
          </div>

          {!hasPdfUrl ? (
            <p className="text-xs text-muted">
              A downloadable Stripe PDF is not available for this invoice yet.
            </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

