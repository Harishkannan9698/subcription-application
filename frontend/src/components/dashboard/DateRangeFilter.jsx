import { Calendar, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';

const PRESETS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom range' },
];

export function DateRangeFilter({ value, onChange, onRefresh, loading = false }) {
  const handlePresetChange = (preset) => {
    onChange({
      preset,
      from: preset === 'custom' ? value.from : '',
      to: preset === 'custom' ? value.to : '',
    });
  };

  return (
    <div className="row-wrap" style={{ justifyContent: 'space-between', width: '100%' }}>
      <div className="row-wrap" style={{ gap: '0.5rem' }}>
        <Calendar size={16} color="#94A3B8" aria-hidden="true" />
        <select
          className="select"
          style={{ width: 'auto', minWidth: '160px' }}
          value={value.preset}
          aria-label="Analytics date range"
          onChange={(event) => handlePresetChange(event.target.value)}
        >
          {PRESETS.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </select>

        {value.preset === 'custom' ? (
          <>
            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={value.from}
              aria-label="Custom start date"
              onChange={(event) =>
                onChange({ ...value, from: event.target.value })
              }
            />
            <span className="text-xs text-muted">to</span>
            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={value.to}
              aria-label="Custom end date"
              onChange={(event) =>
                onChange({ ...value, to: event.target.value })
              }
            />
          </>
        ) : null}
      </div>

      <Button variant="secondary" size="sm" onClick={onRefresh} loading={loading}>
        <RefreshCw size={14} aria-hidden="true" />
        Refresh
      </Button>
    </div>
  );
}

