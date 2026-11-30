import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotificationsDrawer } from './NotificationsDrawer';

const SAMPLE_NOTIFICATIONS = [
  {
    id: 'n-1',
    kind: 'order' as const,
    title: 'Order NC-DEMO-1001 Confirmed',
    message: 'Studio Wireless Headphones marked Confirmed.',
    entityType: 'Order' as const,
    orderNumber: 'NC-DEMO-1001',
    read: false,
    createdAt: '2026-11-30T10:00:00.000Z',
  },
  {
    id: 'n-2',
    kind: 'system' as const,
    title: 'Welcome to NexCart',
    message: 'Your account is active.',
    read: true,
    createdAt: '2026-11-30T09:00:00.000Z',
  },
];

describe('SCR-10 NotificationsDrawer', () => {
  it('renders persisted notifications, unread filter, and mark-read actions', () => {
    const onMarkRead = vi.fn();
    const onMarkAllRead = vi.fn();

    render(
      <MemoryRouter>
        <NotificationsDrawer
          open
          onClose={vi.fn()}
          notifications={SAMPLE_NOTIFICATIONS}
          unreadCount={1}
          onMarkRead={onMarkRead}
          onMarkAllRead={onMarkAllRead}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Order NC-DEMO-1001 Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Welcome to NexCart')).toBeInTheDocument();

    // Filter to Unread tab
    fireEvent.click(screen.getByRole('tab', { name: /unread \(1\)/i }));
    expect(screen.getByText('Order NC-DEMO-1001 Confirmed')).toBeInTheDocument();
    expect(screen.queryByText('Welcome to NexCart')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark read/i }));
    expect(onMarkRead).toHaveBeenCalledWith('n-1');

    fireEvent.click(screen.getByRole('button', { name: /mark all as read/i }));
    expect(onMarkAllRead).toHaveBeenCalledTimes(1);
  });

  it('renders loading, empty, and error retry states', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <NotificationsDrawer
          open
          onClose={vi.fn()}
          notifications={[]}
          unreadCount={0}
          loading
          onMarkRead={vi.fn()}
          onMarkAllRead={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/loading notifications/i)).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <NotificationsDrawer
          open
          onClose={vi.fn()}
          notifications={[]}
          unreadCount={0}
          error="Sync failed"
          onRetry={onRetry}
          onMarkRead={vi.fn()}
          onMarkAllRead={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Sync failed');
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
