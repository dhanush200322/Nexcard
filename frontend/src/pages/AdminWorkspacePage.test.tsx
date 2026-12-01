import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as sellerAdminApi from '../services/sellerAdminApi';
import type {
  AdminOrderDto,
  AdminOverviewDto,
  AdminReviewDto,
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
    fetchAdminReviews: vi.fn(),
    moderateAdminReviewStatus: vi.fn(),
    fetchAdminCategories: vi.fn(),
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

const PUBLISHED_REVIEW: AdminReviewDto = {
  id: 'rev-1',
  product: {
    id: 'p-1',
    title: 'Studio Wireless Headphones',
    slug: 'studio-wireless-headphones',
    rating: 4.5,
    reviewCount: 2,
  },
  authorName: 'Alex Buyer',
  rating: 5,
  title: 'Balanced soundstage',
  comment: 'Comfortable fit and clean highs across long sessions.',
  verifiedPurchase: true,
  status: 'published',
  createdAt: '2026-01-16T10:00:00.000Z',
  updatedAt: '2026-01-16T10:00:00.000Z',
};

const HIDDEN_REVIEW: AdminReviewDto = {
  ...PUBLISHED_REVIEW,
  id: 'rev-2',
  rating: 2,
  title: 'Shipping box scuffed',
  status: 'hidden',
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
    vi.mocked(sellerAdminApi.fetchAdminCategories).mockResolvedValue([]);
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
    vi.mocked(sellerAdminApi.fetchAdminReviews).mockResolvedValue({
      items: [PUBLISHED_REVIEW],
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

describe('AdminWorkspacePage — Task 11 Review Moderation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sellerAdminApi.fetchAdminOverview).mockResolvedValue(OVERVIEW);
    vi.mocked(sellerAdminApi.fetchSellerApplications).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAdminProducts).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAuditLogs).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAdminCategories).mockResolvedValue([]);
    vi.mocked(sellerAdminApi.fetchAdminUsers).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 6, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    vi.mocked(sellerAdminApi.fetchAdminOrders).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 6, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
  });

  it('filters reviews, hides a published review with reason, publishes a hidden review, and handles failures', async () => {
    vi.mocked(sellerAdminApi.fetchAdminReviews)
      .mockResolvedValueOnce({
        items: [PUBLISHED_REVIEW],
        pagination: { page: 1, limit: 6, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      })
      .mockResolvedValueOnce({
        items: [HIDDEN_REVIEW],
        pagination: { page: 1, limit: 6, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      })
      .mockResolvedValue({
        items: [{ ...HIDDEN_REVIEW, status: 'published' }],
        pagination: { page: 1, limit: 6, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      });

    vi.mocked(sellerAdminApi.moderateAdminReviewStatus)
      .mockResolvedValueOnce({ ...PUBLISHED_REVIEW, status: 'hidden' })
      .mockRejectedValueOnce(new Error('Moderation update failed'))
      .mockResolvedValueOnce({ ...HIDDEN_REVIEW, status: 'published' });

    renderAdmin();

    expect(await screen.findByText('Review Moderation (1)')).toBeInTheDocument();
    expect(screen.getByText(/Balanced soundstage/i)).toBeInTheDocument();

    // Hide published review with reason
    fireEvent.click(screen.getByRole('button', { name: 'Hide Review' }));
    expect(await screen.findByText('Hide Review: Balanced soundstage')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Moderation Reason/i), {
      target: { value: 'Off-topic comment' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Hide' }));

    await waitFor(() =>
      expect(sellerAdminApi.moderateAdminReviewStatus).toHaveBeenCalledWith(
        'admin-test-token',
        'rev-1',
        'hidden',
        'Off-topic comment'
      )
    );
    expect(pushToastMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'success', title: 'Review hidden' })
    );

    // Next fetch shows hidden review -> error then publish success
    expect(await screen.findByRole('button', { name: 'Publish Review' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish Review' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm Publish' }));

    await waitFor(() =>
      expect(pushToastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: 'error',
          title: 'Review moderation failed',
          message: 'Moderation update failed',
        })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Publish' }));
    await waitFor(() =>
      expect(pushToastMock).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'success', title: 'Review published' })
      )
    );

    // Filter by status calls API with status
    fireEvent.change(screen.getByLabelText('Review status'), {
      target: { value: 'hidden' },
    });
    await waitFor(() =>
      expect(sellerAdminApi.fetchAdminReviews).toHaveBeenLastCalledWith(
        'admin-test-token',
        expect.objectContaining({ status: 'hidden', page: 1 })
      )
    );
  });

  it('shows loading, empty, and error states for Review Moderation', async () => {
    vi.mocked(sellerAdminApi.fetchAdminReviews)
      .mockRejectedValueOnce(new Error('Reviews fetch failed'))
      .mockResolvedValueOnce({
        items: [],
        pagination: { page: 1, limit: 6, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      });

    renderAdmin();

    expect(await screen.findByText('Review Moderation (0)')).toBeInTheDocument();
    const retryButtons = await screen.findAllByRole('button', { name: /retry/i });
    fireEvent.click(retryButtons[0]);

    expect(await screen.findByText('No reviews found')).toBeInTheDocument();
  });
});
