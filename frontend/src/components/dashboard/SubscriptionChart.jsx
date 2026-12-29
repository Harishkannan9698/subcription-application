import { formatStatusLabel } from '../../utils/formatters';

const STATUS_COLORS = {
  active: '#22C55E',
  trialing: '#3B82F6',
  past_due: '#F59E0B',
  canceled: '#EF4444',
  incomplete: '#64748B',
};

export function SubscriptionChart({
  statusDistribution = [],
  newSubscriptionTrend = [],
  intervalDistribution = [],
}) {
  if (!statusDistribution.length && !newSubscriptionTrend.length) {
    return (
      <p className="text-sm text-muted" style={{ paddingBlock: '2rem', textAlign: 'center' }}>
        No subscription records available for this period.
      </p>
    );
  }

  const maxStatus = Math.max(...statusDistribution.map((s) => s.count), 1);
  const maxTrend = Math.max(...newSubscriptionTrend.map((s) => s.count), 1);

  return (
    <div className="stack">
      {statusDistribution.length ? (
        <div className="stack-sm">
          <div className="text-xs text-muted font-semibold">STATUS DISTRIBUTION</div>
          {statusDistribution.map((item) => (
            <div key={item.status} className="stack-sm" style={{ gap: '0.28rem' }}>
              <div className="row-between text-xs">
                <span>{formatStatusLabel(item.status)}</span>
                <span className="font-semibold">{item.count}</span>
              </div>
              <div className="risk-score__track" style={{ height: '7px' }}>
                <div
                  className="risk-score__fill"
                  style={{
                    width: `${Math.round((item.count / maxStatus) * 100)}%`,
                    backgroundColor: STATUS_COLORS[item.status] || '#8B5CF6',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {intervalDistribution.length ? (
        <div className="row-between" style={{ paddingTop: '0.25rem' }}>
          {intervalDistribution.map((item) => (
            <div key={item.interval} className="preview-kpi" style={{ flex: 1 }}>
              <div className="preview-kpi__label">
                {item.interval === 'year' ? 'Yearly Billing' : 'Monthly Billing'}
              </div>
              <div className="preview-kpi__val">{item.count}</div>
            </div>
          ))}
        </div>
      ) : null}

      {newSubscriptionTrend.length ? (
        <div>
          <div className="text-xs text-muted font-semibold" style={{ marginBottom: '0.35rem' }}>
            NEW SUBSCRIPTIONS TREND
          </div>
          <div className="bar-chart" style={{ height: '130px' }}>
            {newSubscriptionTrend.map((item) => (
              <div key={item.period} className="bar-chart__group">
                <div className="bar-chart__bars">
                  <div
                    className="bar-chart__bar bar-chart__bar--primary"
                    style={{
                      height: `${Math.max(6, Math.round((item.count / maxTrend) * 100))}%`,
                    }}
                    title={`${item.period}: ${item.count}`}
                  />
                </div>
                <span className="bar-chart__label">{item.period.slice(-5)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

