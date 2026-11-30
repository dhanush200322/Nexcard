import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as sellerAdminApi from '../services/sellerAdminApi';
import type {
  AdminOrderDto,
  AdminOverviewDto,
  AdminUserDto,
} from '../services/sellerAdminApi';
import { AdminWorkspacePage } from './AdminWorkspacePage';

const pushToastMock = vi.fn();

vi.mock('../context/useMarketplace', () => ({
  useMarketplace: () => ({
    authToken: 'admin-test-token',
    session: { role: 'admin', name: 'Platform Admin', email: 'admin@nexcart.demo' },
    currency: 'USD',
    setCurrency: vi.fn(),
    cartItems: [],
    cartCount: 0,
    cartSubtotalUsd: 0,
    cartNotices: [],
    dismissCartNotice: vi.fn(),
    clearCartNotices: vi.fn(),
    updateCartQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    clearCart: vi.fn(),
    notifications: [],
    unreadNotificationCount: 0,
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    toasts: [],
    dismissToast: vi.fn(),
    pushToast: pushToastMock,
    formatPrice: (usd: number) => `$${usd.toFixed(2)}`,
    switchDemoRole: vi.fn(),
    authModalOpen: false,
    openAuthModal: vi.fn(),
    closeAuthModal: vi.fn(),
    wishlistCount: 0,
  }),
}));

vi.mock('../services/sellerAdminApi', async () => {
  const actual = await vi.importActual<typeof import('../services/sellerAdminApi')>(
    '../services/sellerAdminApi'
  );
  return {
    ...actual,
    fetchAdminOverview: vi.fn(),
    fetchSellerApplications: vi.fn(),
    fetchAdminProducts: vi.fn(),
    fetchAuditLogs: vi.fn(),
    fetchAdminUsers: vi.fn(),
    updateAdminUserStatus: vi.fn(),
    fetchAdminOrders: vi.fn(),
    fetchAdminOrderById: vi.fn(),
  };
});

const OVERVIEW: AdminOverviewDto = {
  totalUsers: 2,
  sellers: { pending: 0, approved: 1, rejected: 0 },
  products: { active: 12, draft: 0, archived: 0 },
  totalOrders: 1,
  totalAuditLogs: 3,
};

const ADMIN_USER: AdminUserDto = {
  id: 'u-admin',
  name: 'Platform Admin',
  email: 'admin@nexcart.demo',
  role: 'admin',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const CUSTOMER_USER: AdminUserDto = {
  id: 'u-cust',
  name: 'Alex Buyer',
  email: 'alex@nexcart.demo',
  role: 'customer',
  isActive: true,
  createdAt: '2026-01-05T00:00:00.000Z',
  updatedAt: '2026-01-05T00:00:00.000Z',
};

const SAMPLE_ORDER: AdminOrderDto = {
  id: 'ord-1',
  orderNumber: 'NC-DEMO-5501',
  createdAt: '2026-01-15T10:00:00.000Z',
  status: 'Placed',
  paymentMode: 'DEMO_UNPAID',
  currency: 'USD',
  subtotalUsd: 249,
  shippingUsd: 0,
  totalUsd: 249,
  customer: { id: 'u-cust', name: 'Alex Buyer', email: 'alex@nexcart.demo' },
  shippingDestination: { fullName: 'Alex Buyer', city: 'Seattle', country: 'USA' },
  items: [
    {
      productId: 'p-1',
      slug: 'studio-wireless-headphones',
      title: 'Studio Wireless Headphones',
      sellerName: 'Klang Audio',
      unitPriceUsd: 249,
      quantity: 1,
      lineStatus: 'Placed',
    },
  ],
};

function renderAdmin() {
  return render(
    <MemoryRouter>
      <AdminWorkspacePage />
    </MemoryRouter>
  );
}

describe('AdminWorkspacePage — Task 7 User Management & Order Oversight', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sellerAdminApi.fetchAdminOverview).mockResolvedValue(OVERVIEW);
    vi.mocked(sellerAdminApi.fetchSellerApplications).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAdminProducts).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAuditLogs).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAdminUsers).mockResolvedValue({
      items: [ADMIN_USER, CUSTOMER_USER],
      pagination: {
        page: 1,
        limit: 6,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    vi.mocked(sellerAdminApi.fetchAdminOrders).mockResolvedValue({
      items: [SAMPLE_ORDER],
      pagination: {
        page: 1,
        limit: 6,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  });

  it('renders users, disables self-disable, confirms before disabling another user, and shows order detail', async () => {
    vi.mocked(sellerAdminApi.updateAdminUserStatus).mockResolvedValue({
      ...CUSTOMER_USER,
      isActive: false,
    });
    vi.mocked(sellerAdminApi.fetchAdminOrderById).mockResolvedValue(SAMPLE_ORDER);

    renderAdmin();

    expect(await screen.findByText('Platform Admin (You)')).toBeInTheDocument();
    expect(screen.getByText('Alex Buyer')).toBeInTheDocument();
    expect(screen.getByText('NC-DEMO-5501')).toBeInTheDocument();

    const disableButtons = screen.getAllByRole('button', { name: 'Disable' });
    expect(disableButtons[0]).toBeDisabled(); // Self-disable prevented
    expect(disableButtons[1]).toBeEnabled();

    fireEvent.click(disableButtons[1]);
    expect(await screen.findByText('Disable Account: Alex Buyer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Disable' }));

    await waitFor(() =>
      expect(sellerAdminApi.updateAdminUserStatus).toHaveBeenCalledWith(
        'admin-test-token',
        'u-cust',
        false
      )
    );
    expect(pushToastMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success', title: 'Account disabled' })
    );

    // Open Order Detail modal
    fireEvent.click(screen.getByRole('button', { name: 'View Details' }));
    expect(await screen.findByText('Admin Order Oversight — NC-DEMO-5501')).toBeInTheDocument();
    expect(screen.getByText('Line: Placed')).toBeInTheDocument();
  });

  it('handles empty and error states in User Management and Order Oversight', async () => {
    vi.mocked(sellerAdminApi.fetchAdminUsers).mockRejectedValueOnce(new Error('Users failed'));
    vi.mocked(sellerAdminApi.fetchAdminOrders).mockResolvedValueOnce({
      items: [],
      pagination: {
        page: 1,
        limit: 6,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });

    renderAdmin();

    expect(await screen.findByText('No orders found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
