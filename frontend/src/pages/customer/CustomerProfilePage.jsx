import { useState } from 'react';
import { Mail, ShieldCheck, User } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { useActivityTracking } from '../../hooks/useActivityTracking';
import { useToast } from '../../hooks/useToast';
import { formatDate, getInitials } from '../../utils/formatters';

export function CustomerProfilePage() {
  useActivityTracking('viewed_profile');
  const { user, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const { showToast } = useToast();

  const handleRefresh = async () => {
    setRefreshing(true);
    const updated = await refreshUser();
    setRefreshing(false);
    if (updated) {
      showToast({
        title: 'Profile Synced',
        message: 'Latest account details loaded from GET /api/auth/me.',
        variant: 'success',
      });
    }
  };

  return (
    <div className="grid-asymmetric">
      <Card
        title="Profile Information"
        subtitle="Authenticated account details from MongoDB"
      >
        <div className="stack">
          <Input
            id="profile-name"
            label="Full name"
            value={user?.name || ''}
            readOnly
            leftIcon={<User size={16} aria-hidden="true" />}
          />
          <Input
            id="profile-email"
            type="email"
            label="Email address"
            value={user?.email || ''}
            readOnly
            leftIcon={<Mail size={16} aria-hidden="true" />}
          />
          <Input
            id="profile-role"
            label="Account role"
            value={user?.role || ''}
            readOnly
            leftIcon={<ShieldCheck size={16} aria-hidden="true" />}
          />
          <p className="text-xs text-muted">
            Profile editing API endpoints will be added in a future step.
          </p>
          <div>
            <Button
              type="button"
              variant="secondary"
              loading={refreshing}
              onClick={handleRefresh}
            >
              Refresh From Server
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Account Summary" subtitle="Live authenticated session metadata">
        <div className="stack">
          <div className="user-cell">
            <span className="avatar avatar--lg">{getInitials(user?.name || 'SB')}</span>
            <div>
              <div className="user-cell__name" style={{ fontSize: '1.1rem' }}>
                {user?.name || '—'}
              </div>
              <div className="user-cell__sub">{user?.email || '—'}</div>
            </div>
          </div>

          <div className="invoice-meta-grid" style={{ gridTemplateColumns: '1fr' }}>
            <div>
              <div className="text-xs text-muted">Account ID</div>
              <div className="font-semibold" style={{ wordBreak: 'break-all' }}>
                {user?.id || '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Role</div>
              <Badge variant={user?.role === 'admin' ? 'primary' : 'secondary'}>
                {user?.role || '—'}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-muted">Account Status</div>
              <Badge variant={user?.isActive ? 'success' : 'danger'} dot>
                {user?.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <div>
              <div className="text-xs text-muted">Member Since</div>
              <div className="font-semibold">{formatDate(user?.createdAt)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Last Login</div>
              <div className="font-semibold">{formatDate(user?.lastLoginAt)}</div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
