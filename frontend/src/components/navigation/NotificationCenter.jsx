import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Dropdown } from '../ui/Dropdown';
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import { formatDate } from '../../utils/formatters';

export function NotificationCenter() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (targetPage = 1, append = false) => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchMyNotifications({ page: targetPage, limit: 6 });
      const fetched = payload?.data?.notifications || [];
      setItems((prev) => (append ? [...prev, ...fetched] : fetched));
      setUnreadCount(payload?.data?.unreadCount || 0);
      setPage(payload?.data?.pagination?.page || 1);
      setTotalPages(payload?.data?.pagination?.totalPages || 1);
    } catch {
      setError('Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(1, false);
  }, [loadNotifications]);

  const handleItemClick = async (notif) => {
    if (!notif.isRead) {
      try {
        await markNotificationRead(notif.id);
        setItems((prev) =>
          prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Keep current unread state if server request fails.
      }
    }
    if (notif.link && notif.link.startsWith('/')) {
      navigate(notif.link);
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      setError('Could not mark notifications as read.');
    }
  };

  return (
    <Dropdown
      trigger={
        <button
          type="button"
          className="icon-btn"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : 'Notifications'
          }
          onClick={() => loadNotifications(1, false)}
        >
          <Bell size={17} aria-hidden="true" />
          {unreadCount > 0 ? <span className="notif-dot" aria-hidden="true" /> : null}
        </button>
      }
    >
      <div
        className="dropdown__header row-between"
        style={{ minWidth: '280px', gap: '0.5rem' }}
      >
        <span className="text-sm font-semibold">
          Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
        </span>
        {unreadCount > 0 ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleMarkAll}
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
          >
            <CheckCheck size={13} aria-hidden="true" />
            Mark all read
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="text-xs" style={{ padding: '0.75rem', color: '#FCA5A5' }} role="alert">
          {error}
        </div>
      ) : loading && items.length === 0 ? (
        <div className="text-xs text-muted" style={{ padding: '0.9rem' }}>
          Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="text-xs text-muted" style={{ padding: '0.9rem' }}>
          No notifications yet. Real billing, trial, and approval alerts appear here automatically.
        </div>
      ) : (
        <div style={{ maxHeight: '300px', overflowY: 'auto', minWidth: '280px' }}>
          {items.map((notif) => (
            <button
              key={notif.id}
              type="button"
              className="dropdown__item"
              onClick={() => handleItemClick(notif)}
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.15rem',
                background: notif.isRead ? 'transparent' : 'rgba(139, 92, 246, 0.08)',
              }}
            >
              <span className="text-xs font-semibold" style={{ color: '#F8FAFC' }}>
                {!notif.isRead ? '• ' : ''}
                {notif.title}
              </span>
              <span className="text-xs text-muted" style={{ textAlign: 'left', lineHeight: 1.35 }}>
                {notif.message}
              </span>
              <span className="text-xs text-subtle">{formatDate(notif.createdAt)}</span>
            </button>
          ))}
          {page < totalPages ? (
            <button
              type="button"
              className="dropdown__item"
              style={{ justifyContent: 'center', fontSize: '0.75rem' }}
              disabled={loading}
              onClick={() => loadNotifications(page + 1, true)}
            >
              {loading ? 'Loading...' : 'Load more'}
            </button>
          ) : null}
        </div>
      )}
    </Dropdown>
  );
}

