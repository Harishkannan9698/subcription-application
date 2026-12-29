import { formatCurrency } from '../../utils/formatters';

export function RevenueChart({ data = [] }) {
  const width = 560;
  const height = 210;
  const padX = 36;
  const padY = 24;
  const maxValue = Math.max(...data.map((d) => d.mrr), 1) * 1.12;
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;

  const points = data.map((item, idx) => {
    const x = padX + idx * stepX;
    const y = height - padY - (item.mrr / maxValue) * (height - padY * 2);
    return { ...item, x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1]?.x || 0} ${
    height - padY
  } L ${points[0]?.x || 0} ${height - padY} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Monthly recurring revenue demo chart"
      >
        <defs>
          <linearGradient id="sbRevenueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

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

        <path d={areaPath} fill="url(#sbRevenueGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#8B5CF6"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point) => (
          <g key={point.month}>
            <circle
              cx={point.x}
              cy={point.y}
              r="4.5"
              fill="#080B16"
              stroke="#8B5CF6"
              strokeWidth="2.5"
            >
              <title>
                {point.month}: {formatCurrency(point.mrr)}
              </title>
            </circle>
            <text
              x={point.x}
              y={height - 4}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="12"
            >
              {point.month}
            </text>
          </g>
        ))}
      </svg>

      <div className="chart-legend">
        <span className="chart-legend__item">
          <span
            className="chart-legend__swatch"
            style={{ backgroundColor: '#8B5CF6' }}
          />
          Monthly Recurring Revenue (Demo USD)
        </span>
      </div>
    </div>
  );
}

