export function CustomerActivityChart({ data = [] }) {
  const maxVal = Math.max(...data.map((item) => item.logins), 1);

  return (
    <div>
      <div
        className="bar-chart"
        role="img"
        aria-label="Customer weekly login activity demo chart"
      >
        {data.map((item) => (
          <div key={item.label} className="bar-chart__group">
            <div className="bar-chart__bars">
              <div
                className="bar-chart__bar bar-chart__bar--secondary"
                style={{ height: `${Math.round((item.logins / maxVal) * 100)}%` }}
                title={`${item.label}: ${item.logins} logins (demo)`}
              />
            </div>
            <span className="bar-chart__label">{item.label}</span>
          </div>
        ))}
      </div>

      <div className="chart-legend">
        <span className="chart-legend__item">
          <span
            className="chart-legend__swatch"
            style={{ backgroundColor: '#3B82F6' }}
          />
          Daily Active Logins (Demo)
        </span>
      </div>
    </div>
  );
}

