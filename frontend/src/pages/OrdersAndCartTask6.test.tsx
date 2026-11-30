import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoCartDrawer } from '../components/layout/DemoCartDrawer';
import * as authCartOrderApi from '../services/authCartOrderApi';
import type { CartReconciliationNotice, DemoOrder } from '../types/marketplace';
import { CartPage } from './CartPage';
import { OrdersPage } from './OrdersPage';

const dismissCartNoticeMock = vi.fn();

const MOCK_ORDER_1: DemoOrder = {
  id: 'ord-1',
  orderNumber: 'NC-DEMO-1001',
  createdAt: '2026-01-12T10:00:00.000Z',
  status: 'Placed',
  paymentMode: 'DEMO_UNPAID',
  currency: 'USD',
  subtotalUsd: 249,
  shippingUsd: 0,
  totalUsd: 249,
  shippingAddress: {
    fullName: 'Alex Buyer',
    street: '100 Main St',
    city: 'Seattle',
    postalCode: '98101',
    country: 'USA',
  },
  items: [
    {
      productId: 'p-1',
      slug: 'studio-wireless-headphones',
      title: 'Studio Wireless Headphones',
      sellerName: 'Klang Audio',
      unitPriceUsd: 149,
      quantity: 1,
      lineStatus: 'Delivered',
    },
    {
      productId: 'p-2',
      slug: 'architectural-task-lamp',
      title: 'Architectural Task Lamp',
      sellerName: 'Luma Foundry',
      unitPriceUsd: 100,
      quantity: 1,
      lineStatus: 'Placed',
    },
  ],
};

const PRICE_NOTICE: CartReconciliationNotice = {
  productId: 'p-1',
  title: 'Studio Wireless Headphones',
  type: 'price_changed',
  message: 'Studio Wireless Headphones price changed from $249.00 to $229.00.',
  previousPriceUsd: 249,
  newPriceUsd: 229,
};

const STOCK_NOTICE: CartReconciliationNotice = {
  productId: 'p-2',
  title: 'Architectural Task Lamp',
  type: 'stock_clamped',
  message: 'Architectural Task Lamp quantity was adjusted from 5 to 2 based on available stock.',
  previousQuantity: 5,
  newQuantity: 2,
};

let mockNotices: CartReconciliationNotice[] = [];

vi.mock('../context/useMarketplace', () => ({
  useMarketplace: () => ({
    authToken: 'cust-token',
    session: { role: 'customer', name: 'Alex Buyer', email: 'alex@nexcart.demo' },
    currency: 'USD',
    setCurrency: vi.fn(),
    cartItems: [
      {
        productId: 'p-1',
        slug: 'studio-wireless-headphones',
        title: 'Studio Wireless Headphones',
        sellerName: 'Klang Audio',
        unitPriceUsd: 229,
        quantity: 1,
        maxStock: 8,
      },
    ],
    cartCount: 1,
    cartSubtotalUsd: 229,
    cartNotices: mockNotices,
    dismissCartNotice: dismissCartNoticeMock,
    clearCartNotices: vi.fn(),
    addToCart: vi.fn(),
    updateCartQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    clearCart: vi.fn(),
    orders: [MOCK_ORDER_1],
    notifications: [],
    unreadNotificationCount: 0,
    notificationsLoading: false,
    notificationsError: null,
    refreshNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    toasts: [],
    pushToast: vi.fn(),
    dismissToast: vi.fn(),
    switchDemoRole: vi.fn(),
    authModalOpen: false,
    openAuthModal: vi.fn(),
    closeAuthModal: vi.fn(),
    wishlistCount: 0,
    formatPrice: (usd: number) => `$${usd.toFixed(2)}`,
  }),
}));

vi.mock('../services/authCartOrderApi', async () => {
  const actual = await vi.importActual<typeof import('../services/authCartOrderApi')>(
    '../services/authCartOrderApi'
  );
  return {
    ...actual,
    fetchServerOrdersPage: vi.fn(),
    fetchServerOrderById: vi.fn(),
  };
});

describe('Task 6 — Orders Pagination/Detail & Cart Reconciliation Notices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNotices = [];
  });

  it('renders paginated OrdersPage, per-line vs overall status, and Order Detail modal with error retry', async () => {
    vi.mocked(authCartOrderApi.fetchServerOrdersPage).mockResolvedValue({
      items: [MOCK_ORDER_1],
      pagination: {
        page: 1,
        limit: 5,
        total: 8,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      },
    });

    render(
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('NC-DEMO-1001')).toBeInTheDocument();
    expect(screen.getByText('Order: Placed')).toBeInTheDocument();
    expect(screen.getByText('Item: Delivered')).toBeInTheDocument();
    expect(screen.getByText('Item: Placed')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Catalog pagination' })).toBeInTheDocument();

    // Pagination page 2 request
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await waitFor(() =>
      expect(authCartOrderApi.fetchServerOrdersPage).toHaveBeenCalledWith('cust-token', {
        page: 2,
        limit: 5,
      })
    );

    // Order Detail modal error + retry recovery
    vi.mocked(authCartOrderApi.fetchServerOrderById).mockRejectedValueOnce(
      new Error('Order not found')
    );
    fireEvent.click(screen.getByRole('button', { name: 'View Details' }));
    expect(await screen.findByText('Order not found')).toBeInTheDocument();

    vi.mocked(authCartOrderApi.fetchServerOrderById).mockResolvedValueOnce(MOCK_ORDER_1);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Order Details — NC-DEMO-1001')).toBeInTheDocument();
    expect(screen.getByText(/Overall Status: Placed/i)).toBeInTheDocument();
  });

  it('renders price and stock reconciliation notices in CartPage and supports dismissing them', () => {
    mockNotices = [PRICE_NOTICE, STOCK_NOTICE];
    render(
      <MemoryRouter>
        <CartPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Price updated')).toBeInTheDocument();
    expect(screen.getByText(PRICE_NOTICE.message)).toBeInTheDocument();
    expect(screen.getByText('Quantity adjusted')).toBeInTheDocument();
    expect(screen.getByText(STOCK_NOTICE.message)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss Studio Wireless Headphones notice' })
    );
    expect(dismissCartNoticeMock).toHaveBeenCalledWith('p-1', 'price_changed');
  });

  it('renders reconciliation notices inside DemoCartDrawer', () => {
    render(
      <MemoryRouter>
        <DemoCartDrawer
          open
          onClose={vi.fn()}
          items={[]}
          currency="USD"
          subtotalUsd={0}
          notices={[STOCK_NOTICE]}
          onDismissNotice={dismissCartNoticeMock}
          onUpdateQuantity={vi.fn()}
          onRemoveItem={vi.fn()}
          onClearCart={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Quantity adjusted')).toBeInTheDocument();
    expect(screen.getByText(STOCK_NOTICE.message)).toBeInTheDocument();
  });
});
