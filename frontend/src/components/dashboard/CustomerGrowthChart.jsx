export function CustomerGrowthChart({ data = [] }) {
  if (!data.length) {
    return (
      <p className="text-sm text-muted" style={{ paddingBlock: '2rem', textAlign: 'center' }}>
        No new customer registrations recorded in this period.
      </p>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.count), 1);

  return (
    <div>
      <div className="bar-chart" role="img" aria-label="Customer growth bar chart">
        {data.map((item) => (
          <div key={item.period} className="bar-chart__group">
            <div className="bar-chart__bars">
              <div
                className="bar-chart__bar bar-chart__bar--secondary"
                style={{
                  height: `${Math.max(6, Math.round((item.count / maxVal) * 100))}%`,
                }}
                title={`${item.period}: ${item.count} new customer(s)`}
              />
            </div>
            <span className="bar-chart__label">{item.period.slice(-5)}</span>
          </div>
        ))}
      </div>

      <div className="chart-legend">
        <span className="chart-legend__item">
          <span className="chart-legend__swatch" style={{ backgroundColor: '#3B82F6' }} />
          New Customer Registrations (UTC)
        </span>
      </div>
    </div>
  );
}

