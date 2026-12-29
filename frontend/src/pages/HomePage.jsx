import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, Server } from 'lucide-react';
import { BasicButton } from '../components/ui/BasicButton';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { API_BASE_URL, checkApiHealth } from '../services/api';

const STATUS_META = {
  loading: {
    pillClass: 'status-pill status-pill--loading',
    label: 'Checking API...',
  },
  online: {
    pillClass: 'status-pill status-pill--online',
    label: 'API Online',
  },
  degraded: {
    pillClass: 'status-pill status-pill--degraded',
    label: 'API Online · DB Disconnected',
  },
  offline: {
    pillClass: 'status-pill status-pill--offline',
    label: 'API Unavailable',
  },
};

export function HomePage() {
  const [health, setHealth] = useState({
    status: 'loading',
    message: 'Connecting to SubscribeBox backend API...',
    data: null,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadHealth = useCallback(async () => {
    setIsRefreshing(true);
    setHealth((prev) => ({
      ...prev,
      status: 'loading',
      message: 'Checking backend health endpoint...',
    }));

    const result = await checkApiHealth();
    setHealth(result);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const statusMeta = STATUS_META[health.status] || STATUS_META.offline;
  const formattedTime = health.data?.timestamp
    ? new Date(health.data.timestamp).toLocaleTimeString()
    : 'Not available';

  return (
    <section className="hero">
      <div className="hero__eyebrow">
        <Activity size={15} aria-hidden="true" />
        <span>AI-Powered Subscription Management Platform</span>
      </div>

      <h1 className="heading-display">
        Subscriptions made simple.
        <br />
        <span className="heading-gradient">Growth made smarter.</span>
      </h1>

      <p className="hero__description">
        Manage subscriptions, track billing and discover smarter customer
        retention with SubscribeBox.
      </p>

      <div className="card status-card" aria-live="polite">
        <div className="status-card__header">
          <div className="status-card__title">
            <Server size={18} aria-hidden="true" />
            <span>Backend Connection Status</span>
          </div>

          <span className={statusMeta.pillClass}>
            {health.status === 'loading' ? (
              <LoadingSpinner label={statusMeta.label} />
            ) : (
              <>
                <span className="status-dot" aria-hidden="true" />
                <span>{statusMeta.label}</span>
              </>
            )}
          </span>
        </div>

        <p className="status-card__message">{health.message}</p>

        <div className="status-grid">
          <div className="status-metric">
            <span className="status-metric__label">Server</span>
            <span className="status-metric__value">
              {health.data?.server ||
                (health.status === 'loading' ? 'checking' : 'unreachable')}
            </span>
          </div>

          <div className="status-metric">
            <span className="status-metric__label">Database</span>
            <span className="status-metric__value">
              {health.data?.database ||
                (health.status === 'loading' ? 'checking' : 'unknown')}
            </span>
          </div>

          <div className="status-metric">
            <span className="status-metric__label">Environment</span>
            <span className="status-metric__value">
              {health.data?.environment || '—'}
            </span>
          </div>
        </div>

        <div className="status-card__footer">
          <span>
            Endpoint: {API_BASE_URL}/health · Last check: {formattedTime}
          </span>

          <BasicButton
            variant="secondary"
            size="sm"
            onClick={loadHealth}
            disabled={isRefreshing}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{isRefreshing ? 'Checking...' : 'Check Again'}</span>
          </BasicButton>
        </div>
      </div>
    </section>
  );
}

