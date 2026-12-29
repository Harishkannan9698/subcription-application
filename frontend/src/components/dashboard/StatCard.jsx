export function StatCard({
  label,
  value,
  meta = null,
  icon = null,
  iconTone = 'primary',
  trend = null,
  trendDirection = 'positive',
}) {
  return (
    <div className="stat-card">
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        {icon ? (
          <span className={`stat-card__icon stat-card__icon--${iconTone}`}>
            {icon}
          </span>
        ) : null}
      </div>

      <div className="stat-card__value">{value}</div>

      {meta || trend ? (
        <div className="stat-card__meta">
          {trend ? (
            <span
              className={
                trendDirection === 'negative' ? 'trend-negative' : 'trend-positive'
              }
            >
              {trend}
            </span>
          ) : null}
          {meta ? <span>{meta}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

