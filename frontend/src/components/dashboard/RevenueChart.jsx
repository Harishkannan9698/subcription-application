import { formatCurrency } from '../../utils/formatters';

export function RevenueChart({ trend = [], revenueByPlan = [] }) {
  // Group trend series by currency so multiple currencies are never added together.
  const currencies = [...new Set(trend.map((item) => item.currency))];
  const primaryCurrency = currencies[0] || 'usd';
  const primaryTrend = trend.filter((item) => item.currency === primaryCurrency);

  const width = 560;
  const height = 200;
  const padX = 38;
  const padY = 22;
  const maxVal = Math.max(...primaryTrend.map((d) => d.revenue), 1) * 1.15;
  const stepX =
    primaryTrend.length > 1 ? (width - padX * 2) / (primaryTrend.length - 1) : 0;

  const points = primaryTrend.map((item, idx) => {
    const x = primaryTrend.length === 1 ? width / 2 : padX + idx * stepX;
    const y = height - padY - (item.revenue / maxVal) * (height - padY * 2);
    return { ...item, x, y };
  });

  const linePath =
    points.length > 1
      ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
      : '';

  const maxPlanRev = Math.max(...revenueByPlan.map((p) => p.revenue), 1);

  if (!primaryTrend.length && !revenueByPlan.length) {
    return (
      <p className="text-sm text-muted" style={{ paddingBlock: '2rem', textAlign: 'center' }}>
        No confirmed paid invoices found for the selected period.
      </p>
    );
  }

  return (
    <div className="stack">
      {primaryTrend.length ? (
        <div>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="chart-svg"
            role="img"
            aria-label="Paid invoice revenue trend chart"
          >
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = height - padY - ratio * (height - padY * 2);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#27324A"
                  strokeDasharray="4 4"
                />
              );
            })}

            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke="#8B5CF6"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {points.map((point) => (
              <g key={point.period}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="4.5"
                  fill="#080B16"
                  stroke="#8B5CF6"
                  strokeWidth="2.5"
                >
                  <title>
                    {point.period}: {formatCurrency(point.revenue, primaryCurrency)} ({point.invoiceCount} paid)
                  </title>
                </circle>
                <text
                  x={point.x}
                  y={height - 4}
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontSize="10"
                >
                  {point.period.slice(-5)}
                </text>
              </g>
            ))}
          </svg>
          <div className="chart-legend">
            <span className="chart-legend__item">
              <span className="chart-legend__swatch" style={{ backgroundColor: '#8B5CF6' }} />
              Collected Revenue ({primaryCurrency.toUpperCase()})
            </span>
            {currencies.length > 1 ? (
              <span className="text-xs text-muted">
                Note: Showing {primaryCurrency.toUpperCase()} trend separately; other currencies are not combined.
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {revenueByPlan.length ? (
        <div className="stack-sm">
          <div className="text-xs text-muted font-semibold">REVENUE BY PLAN</div>
          {revenueByPlan.map((entry) => (
            <div key={`${entry.planId}-${entry.currency}`} className="stack-sm" style={{ gap: '0.3rem' }}>
              <div className="row-between text-xs">
                <span style={{ textTransform: 'capitalize' }}>
                  {entry.planId} ({entry.currency.toUpperCase()})
                </span>
                <span className="font-semibold">
                  {formatCurrency(entry.revenue, entry.currency)} · {entry.invoiceCount} invoice(s)
                </span>
              </div>
              <div className="risk-score__track" style={{ height: '7px' }}>
                <div
                  className="risk-score__fill"
                  style={{
                    width: `${Math.round((entry.revenue / maxPlanRev) * 100)}%`,
                    background: 'linear-gradient(90deg, #8B5CF6, #3B82F6)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

