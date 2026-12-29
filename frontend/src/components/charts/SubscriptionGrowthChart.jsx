export function SubscriptionGrowthChart({ data = [] }) {
  const maxVal = Math.max(
    ...data.map((item) => Math.max(item.active, item.trials)),
    1
  );

  return (
    <div>
      <div
        className="bar-chart"
        role="img"
        aria-label="Subscription growth demo bar chart"
      >
        {data.map((item) => (
          <div key={item.month} className="bar-chart__group">
            <div className="bar-chart__bars">
              <div
                className="bar-chart__bar bar-chart__bar--primary"
                style={{ height: `${Math.round((item.active / maxVal) * 100)}%` }}
                title={`${item.month} Active: ${item.active}`}
              />
              <div
                className="bar-chart__bar bar-chart__bar--secondary"
                style={{ height: `${Math.round((item.trials / maxVal) * 100)}%` }}
                title={`${item.month} Trials: ${item.trials}`}
              />
            </div>
            <span className="bar-chart__label">{item.month}</span>
          </div>
        ))}
      </div>

      <div className="chart-legend">
        <span className="chart-legend__item">
          <span
            className="chart-legend__swatch"
            style={{ backgroundColor: '#8B5CF6' }}
          />
          Active Subscriptions
        </span>
        <span className="chart-legend__item">
          <span
            className="chart-legend__swatch"
            style={{ backgroundColor: '#3B82F6' }}
          />
          Free Trials
        </span>
      </div>
    </div>
  );
}

