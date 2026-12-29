import { useEffect, useState } from 'react';
import { Mail, RefreshCw, Save, Server } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useToast } from '../../hooks/useToast';
import { checkApiHealth } from '../../services/api';
import { getSmtpStatus } from '../../services/emailService';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    platformName: 'SubscribeBox',
    supportEmail: 'hello@subscribebox.example',
    trialDays: '7',
    highRiskThreshold: '60',
  });
  const [apiHealth, setApiHealth] = useState({
    status: 'loading',
    message: 'Checking backend API status...',
  });
  const [smtpStatus, setSmtpStatus] = useState({
    configured: false,
    message: 'Checking SMTP configuration...',
  });
  const { showToast } = useToast();

  const refreshHealth = async () => {
    setApiHealth({ status: 'loading', message: 'Checking backend API status...' });
    const [healthRes, smtpRes] = await Promise.all([
      checkApiHealth(),
      getSmtpStatus().catch(() => ({
        data: { configured: false },
        message: 'Could not check SMTP status.',
      })),
    ]);
    setApiHealth(healthRes);
    setSmtpStatus({
      configured: Boolean(smtpRes?.data?.configured),
      message: smtpRes?.message || '',
    });
  };

  useEffect(() => {
    refreshHealth();
  }, []);

  const handleSave = (event) => {
    event.preventDefault();
    showToast({
      title: 'Admin Settings Saved (Demo)',
      message: 'Values are stored locally for UI preview only.',
      variant: 'success',
    });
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
        title="Platform Configuration (Demo)"
        subtitle="Preview controls for future backend settings"
      >
        <form className="stack" onSubmit={handleSave}>
          <div className="grid-2">
            <Input
              id="admin-platform-name"
              label="Platform Name"
              value={settings.platformName}
              onChange={(event) =>
                setSettings((prev) => ({ ...prev, platformName: event.target.value }))
              }
            />
            <Input
              id="admin-support-email"
              type="email"
              label="Support Email (Placeholder)"
              value={settings.supportEmail}
              onChange={(event) =>
                setSettings((prev) => ({ ...prev, supportEmail: event.target.value }))
              }
            />
            <Input
              id="admin-trial-days"
              type="number"
              label="Default Free Trial (Days)"
              value={settings.trialDays}
              onChange={(event) =>
                setSettings((prev) => ({ ...prev, trialDays: event.target.value }))
              }
            />
            <Input
              id="admin-risk-threshold"
              type="number"
              label="High-Risk Churn Threshold"
              value={settings.highRiskThreshold}
              onChange={(event) =>
                setSettings((prev) => ({
                  ...prev,
                  highRiskThreshold: event.target.value,
                }))
              }
            />
          </div>

          <div>
            <Button type="submit" variant="primary">
              <Save size={15} aria-hidden="true" />
              Save Settings (Demo)
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="SMTP Email Configuration Status"
        subtitle="Safe non-secret check of backend Nodemailer variables"
        action={
          <Badge variant={smtpStatus.configured ? 'success' : 'warning'} dot>
            {smtpStatus.configured ? 'SMTP Configured' : 'SMTP Missing'}
          </Badge>
        }
      >
        <div className="row-wrap text-sm text-muted">
          <Mail size={16} aria-hidden="true" />
          <span>{smtpStatus.message}</span>
        </div>
      </Card>

      <Card
        title="Backend API Health"
        subtitle="Live check against GET /api/health"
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
            Refresh
          </Button>
        </div>
      </Card>
    </div>
  );
}
