export function AnalyticsStatCard({
  label,
  value,
  meta = null,
  trend = null,
  trendDirection = 'neutral',
  icon = null,
  iconTone = 'primary',
  loading = false,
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

      {loading ? (
        <div className="skeleton" style={{ height: '1.9rem', width: '62%' }} />
      ) : (
        <div className="stat-card__value">{value}</div>
      )}

      {meta || trend ? (
        <div className="stat-card__meta">
          {trend ? (
            <span
              className={
                trendDirection === 'positive'
                  ? 'trend-positive'
                  : trendDirection === 'negative'
                    ? 'trend-negative'
                    : 'text-muted'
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

