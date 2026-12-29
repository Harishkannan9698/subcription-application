export function ChurnDistributionChart({ distribution, averageRiskScore = 0 }) {
  const low = distribution?.LOW || 0;
  const medium = distribution?.MEDIUM || 0;
  const high = distribution?.HIGH || 0;
  const total = low + medium + high;

  if (total === 0) {
    return (
      <p className="text-sm text-muted" style={{ paddingBlock: '2rem', textAlign: 'center' }}>
        No churn risk assessments recorded yet. Run an assessment on Churn Monitoring.
      </p>
    );
  }

  const maxVal = Math.max(low, medium, high, 1);

  return (
    <div className="stack">
      <div className="bar-chart" style={{ height: '150px' }} role="img" aria-label="Churn risk distribution chart">
        {[
          { label: 'LOW', count: low, color: '#22C55E' },
          { label: 'MEDIUM', count: medium, color: '#F59E0B' },
          { label: 'HIGH', count: high, color: '#EF4444' },
        ].map((bucket) => (
          <div key={bucket.label} className="bar-chart__group">
            <div className="bar-chart__bars">
              <div
                className="bar-chart__bar"
                style={{
                  width: '44px',
                  height: `${bucket.count > 0 ? Math.max(8, Math.round((bucket.count / maxVal) * 100)) : 2}%`,
                  backgroundColor: bucket.color,
                }}
                title={`${bucket.label}: ${bucket.count}`}
              />
            </div>
            <span className="bar-chart__label">
              {bucket.label} ({bucket.count})
            </span>
          </div>
        ))}
      </div>

      <div className="row-between text-xs text-muted">
        <span>Total Latest Assessments: <strong>{total}</strong></span>
        <span>Avg Churn Risk Score: <strong>{averageRiskScore} / 95</strong></span>
      </div>
    </div>
  );
}

