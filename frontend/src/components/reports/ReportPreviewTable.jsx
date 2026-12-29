import { AlertCircle } from 'lucide-react';
import { formatDate, formatStatusLabel } from '../../utils/formatters';
import { Pagination } from '../tables/Pagination';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

function formatCellValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (
    [
      'registrationDate',
      'lastLoginAt',
      'startDate',
      'trialEnd',
      'currentPeriodEnd',
      'canceledAt',
      'invoiceDate',
      'paidAt',
      'assessmentDate',
      'timestamp',
    ].includes(key)
  ) {
    return formatDate(value);
  }
  if (['status', 'accountStatus', 'subscriptionStatus', 'riskLevel'].includes(key)) {
    return <Badge variant="neutral">{formatStatusLabel(String(value))}</Badge>;
  }
  return String(value);
}

export function ReportPreviewTable({
  columns = [],
  rows = [],
  pagination,
  loading = false,
  error = '',
  onPageChange,
  onRetry,
}) {
  if (loading) {
    return (
      <div className="stack-sm" style={{ paddingBlock: '1rem' }}>
        <div className="skeleton skeleton--tall" />
        <div className="skeleton skeleton--tall" />
        <div className="skeleton skeleton--tall" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state">
        <AlertCircle size={24} color="#EF4444" aria-hidden="true" />
        <h4 className="empty-state__title">Could not load report</h4>
        <p className="empty-state__desc">{error}</p>
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <EmptyState
        title="No records matched this report"
        description="Adjust your date range or filters, or verify MongoDB records exist for this report type."
      />
    );
  }

  return (
    <div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={row.subscriptionId || row.invoiceNumber || `${idx}`}>
                {columns.map((col) => (
                  <td key={col.key}>{formatCellValue(col.key, row[col.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.limit}
        onPageChange={onPageChange}
      />
    </div>
  );
}

