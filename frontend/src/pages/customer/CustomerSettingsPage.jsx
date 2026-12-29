import { useEffect, useState } from 'react';
import { RefreshCw, Server } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useToast } from '../../hooks/useToast';
import { useActivityTracking } from '../../hooks/useActivityTracking';
import { checkApiHealth } from '../../services/api';
import { extractApiError } from '../../services/authService';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../../services/emailService';

function PreferenceToggle({ label, description, checked, disabled = false, onChange }) {
  return (
    <div className="row-between" style={{ paddingBlock: '0.5rem' }}>
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-muted">{description}</div>
      </div>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        style={disabled ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
      >
        <span className={`switch__track ${checked ? 'switch__track--on' : ''}`}>
          <span className="switch__thumb" />
        </span>
      </button>
    </div>
  );
}

export function CustomerSettingsPage() {
  useActivityTracking('viewed_settings');
  const [prefs, setPrefs] = useState({
    paymentEmailsEnabled: true,
    subscriptionEmailsEnabled: true,
    productUpdatesEnabled: false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [apiHealth, setApiHealth] = useState({
    status: 'loading',
    message: 'Checking backend API connection...',
  });
  const { showToast } = useToast();

  const refreshHealth = async () => {
    setApiHealth({ status: 'loading', message: 'Checking backend API...' });
    const result = await checkApiHealth();
    setApiHealth(result);
  };

  useEffect(() => {
    refreshHealth();
    getNotificationPreferences()
      .then((payload) => {
        if (payload?.data?.preferences) {
          setPrefs(payload.data.preferences);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleProductUpdates = async (nextValue) => {
    setSavingPrefs(true);
    try {
      const payload = await updateNotificationPreferences({
        productUpdatesEnabled: nextValue,
      });
      if (payload?.data?.preferences) {
        setPrefs(payload.data.preferences);
      }
      showToast({
        title: 'Preference Saved',
        message: `Product update emails ${nextValue ? 'enabled' : 'disabled'}.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Could Not Save Preference',
        message: extractApiError(err).message,
        variant: 'error',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const badgeVariant =
    apiHealth.status === 'online'
      ? 'success'
      : apiHealth.status === 'degraded'
        ? 'warning'
        : apiHealth.status === 'offline'
          ? 'danger'
          : 'neutral';

  return (
    <div className="stack">
      <Card
        title="Notification Preferences"
        subtitle="Essential billing notifications stay enabled; optional product updates are your choice."
      >
        <div className="stack-sm">
          <PreferenceToggle
            label="Payment &amp; Billing Emails (Required)"
            description="Receipts and failed payment notices required for billing transparency."
            checked={prefs.paymentEmailsEnabled}
            disabled
            onChange={() => {}}
          />
          <PreferenceToggle
            label="Subscription Lifecycle Emails (Required)"
            description="Trial start, renewal, and cancellation confirmations."
            checked={prefs.subscriptionEmailsEnabled}
            disabled
            onChange={() => {}}
          />
          <PreferenceToggle
            label="Product Announcements (Optional)"
            description="Occasional updates about new SubscribeBox features. Never sent without opt-in."
            checked={prefs.productUpdatesEnabled}
            disabled={savingPrefs}
            onChange={handleToggleProductUpdates}
          />
        </div>
      </Card>

      <Card
        title="Backend API Status"
        subtitle="Live health check inherited from Step 1"
        action={
          <Badge variant={badgeVariant} dot>
            {apiHealth.status === 'online'
              ? 'API Online'
              : apiHealth.status === 'degraded'
                ? 'API Online · DB Disconnected'
                : apiHealth.status === 'loading'
                  ? 'Checking...'
                  : 'API Unavailable'}
          </Badge>
        }
      >
        <div className="row-between">
          <div className="row-wrap text-sm text-muted">
            <Server size={16} aria-hidden="true" />
            <span>{apiHealth.message}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshHealth}>
            <RefreshCw size={14} aria-hidden="true" />
            Check Again
          </Button>
        </div>
      </Card>
    </div>
  );
}
