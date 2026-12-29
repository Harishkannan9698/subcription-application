import { useState } from 'react';
import { Download } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { downloadReportCsv } from '../../services/reportService';
import { Button } from '../ui/Button';

export function ReportExportButton({
  reportType,
  params = {},
  label = 'Export CSV',
  variant = 'outline',
  size = 'sm',
}) {
  const [exporting, setExporting] = useState(false);
  const { showToast } = useToast();

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const result = await downloadReportCsv(reportType, params);
      if (result.success) {
        showToast({
          title: 'CSV Export Ready',
          message: `Downloaded ${result.filename}`,
          variant: 'success',
        });
      } else {
        showToast({
          title: 'Export Failed',
          message: result.message || 'Could not export CSV report.',
          variant: 'error',
        });
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      loading={exporting}
      disabled={exporting}
      onClick={handleExport}
    >
      <Download size={14} aria-hidden="true" />
      {exporting ? 'Exporting...' : label}
    </Button>
  );
}

