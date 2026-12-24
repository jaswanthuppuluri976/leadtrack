import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Handshake, AlertTriangle, Target, Briefcase } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/notificationService';
import type { NotificationItem } from '../../types';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatISTDateTime } from '../../utils/dateIST';

const iconFor = (type: NotificationItem['type']) => {
  switch (type) {
    case 'meeting':
      return <Handshake className="w-4 h-4 text-brand-primary" />;
    case 'warning':
      return <AlertTriangle className="w-4 h-4 text-status-warning" />;
    case 'target':
      return <Target className="w-4 h-4 text-status-success" />;
    case 'lead':
      return <Briefcase className="w-4 h-4 text-indigo-600" />;
    default:
      return <Bell className="w-4 h-4 text-ink-secondary" />;
  }
};

export const Notifications: React.FC = () => {
  const { user, refreshNotifications } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      setItems(await getNotifications(user.profile.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpen = async (n: NotificationItem) => {
    if (!user) return;
    if (!n.is_read) {
      await markNotificationRead(user.profile.id, n.id);
      await refreshNotifications();
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    }
    const role = user.profile.role;
    if (n.related_entity === 'meeting') {
      navigate(role === 'master_admin' ? '/master-admin/meetings' : role === 'do_admin' ? '/do/meetings' : '/agent/meetings');
    } else if (n.related_entity === 'stale_leads' && role === 'do_admin') {
      navigate('/do/stale-leads');
    } else if (n.related_entity === 'follow_ups' && role === 'agent') {
      navigate('/agent/follow-ups');
    } else if (n.related_entity === 'performance' && role === 'agent') {
      navigate('/agent/performance');
    }
  };

  const handleMarkAll = async () => {
    if (!user) return;
    await markAllNotificationsRead(user.profile.id);
    await refreshNotifications();
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    showToast('All notifications marked as read.', 'success');
  };

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread notification(s)`}
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={() => void handleMarkAll()} className="lt-btn-secondary">
              <CheckCheck className="w-4 h-4" /> Mark All Read
            </button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState title="No notifications yet" description="Meeting requests, follow-up reminders, and alerts will appear here." />
      ) : (
        <div className="lt-card divide-y divide-slate-100">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => void handleOpen(n)}
              className={`w-full text-left p-4 flex items-start gap-3 hover:bg-slate-50 transition-colors ${
                !n.is_read ? 'bg-brand-soft/40' : ''
              }`}
            >
              <span className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center shrink-0">
                {iconFor(n.type)}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm ${!n.is_read ? 'font-semibold text-ink-main' : 'font-medium text-ink-secondary'}`}>
                    {n.title}
                  </p>
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-brand-primary shrink-0" />}
                </div>
                <p className="text-xs text-ink-secondary mt-0.5">{n.message}</p>
                <p className="text-[11px] text-ink-muted mt-1">{formatISTDateTime(n.created_at)}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
