import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AppNotification } from '../../types/marketplace';
import { Badge, Button, Drawer } from '../ui';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  unreadCount: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  unreadCount,
  loading = false,
  error = null,
  onRetry,
  onMarkRead,
  onMarkAllRead,
}: NotificationsDrawerProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visibleItems =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Notifications (${unreadCount} unread)`}
      side="right"
      footer={
        unreadCount > 0 ? (
          <Button variant="secondary" fullWidth onClick={onMarkAllRead}>
            <CheckCheck size={15} aria-hidden="true" />
            <span>Mark all as read</span>
          </Button>
        ) : undefined
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
          role="tablist"
          aria-label="Filter notifications"
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              type="button"
              size="sm"
              role="tab"
              aria-selected={filter === 'all'}
              variant={filter === 'all' ? 'primary' : 'secondary'}
              onClick={() => setFilter('all')}
            >
              All ({notifications.length})
            </Button>
            <Button
              type="button"
              size="sm"
              role="tab"
              aria-selected={filter === 'unread'}
              variant={filter === 'unread' ? 'primary' : 'secondary'}
              onClick={() => setFilter('unread')}
            >
              Unread ({unreadCount})
            </Button>
          </div>
        </div>

        <div className="sr-only" role="status" aria-live="polite">
          {unreadCount > 0
            ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
            : 'All notifications read'}
        </div>

        {loading ? (
          <div
            role="status"
            aria-label="Loading notifications"
            style={{ padding: '20px 0', color: 'var(--nc-text-secondary)', fontSize: '14px' }}
          >
            Syncing notifications...
          </div>
        ) : error ? (
          <div
            role="alert"
            style={{
              padding: '12px',
              borderRadius: 'var(--nc-radius-sm)',
              border: '1px solid var(--nc-error)',
              color: 'var(--nc-error)',
              fontSize: '13px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <span>{error}</span>
            {onRetry && (
              <Button size="sm" variant="secondary" onClick={onRetry}>
                Retry
              </Button>
            )}
          </div>
        ) : visibleItems.length === 0 ? (
          <div
            style={{
              padding: '32px 12px',
              textAlign: 'center',
              color: 'var(--nc-text-secondary)',
              fontSize: '14px',
            }}
          >
            <Bell size={24} aria-hidden="true" style={{ marginBottom: '8px', opacity: 0.6 }} />
            <p style={{ margin: 0 }}>
              {filter === 'unread'
                ? 'You have no unread notifications.'
                : 'No notifications yet.'}
            </p>
          </div>
        ) : (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {visibleItems.map((item) => (
              <li
                key={item.id}
                style={{
                  padding: '12px',
                  borderRadius: 'var(--nc-radius-md)',
                  border: '1px solid var(--nc-border)',
                  backgroundColor: item.read ? 'var(--nc-surface)' : 'var(--nc-brand-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <strong style={{ fontSize: '14px', color: 'var(--nc-text-primary)' }}>
                    {item.title}
                  </strong>
                  <Badge variant={item.read ? 'neutral' : 'brand'}>
                    {item.read ? 'Read' : 'Unread'}
                  </Badge>
                </div>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                  {item.message}
                </p>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    marginTop: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {(item.kind === 'order' || item.entityType === 'Order') && (
                      <Link
                        to="/orders"
                        onClick={onClose}
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          color: 'var(--nc-brand-primary)',
                        }}
                      >
                        View Order &rarr;
                      </Link>
                    )}
                  </div>
                  {!item.read && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onMarkRead(item.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
