import { Eye } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ReportExportButton } from './ReportExportButton';

export function ReportCard({
  report,
  selected = false,
  recordCount = null,
  onPreview,
  exportParams = {},
}) {
  const Icon = report.icon;

  return (
    <Card
      highlighted={selected}
      interactive={!selected}
      compact
      className="stack-sm"
    >
      <div className="row-between">
        <div className="row-wrap" style={{ gap: '0.6rem' }}>
          <span className={`stat-card__icon stat-card__icon--${report.tone}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold">{report.title}</h3>
            {recordCount !== null ? (
              <Badge variant="neutral">{recordCount} record(s)</Badge>
            ) : null}
          </div>
        </div>
      </div>

      <p className="text-xs text-muted" style={{ flex: 1 }}>
        {report.description}
      </p>

      <div className="row-wrap" style={{ gap: '0.5rem' }}>
        <Button
          variant={selected ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => onPreview(report.key)}
        >
          <Eye size={14} aria-hidden="true" />
          Preview
        </Button>
        <ReportExportButton
          reportType={report.key}
          params={exportParams}
          label="Export CSV"
        />
      </div>
    </Card>
  );
}

