import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import * as apiContract from '../services/apiContract';
import * as authCartOrderApi from '../services/authCartOrderApi';
import * as notificationApi from '../services/notificationApi';
import * as wishlistApi from '../services/wishlistApi';
import { MarketplaceProvider } from './MarketplaceContext';
import { useMarketplace } from './useMarketplace';

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

vi.mock('../services/apiContract', async () => {
  const actual = await vi.importActual<typeof import('../services/apiContract')>(
    '../services/apiContract'
  );
  return {
    ...actual,
    isLiveCatalogEnabled: vi.fn(() => true),
  };
});

vi.mock('../services/authCartOrderApi', async () => {
  const actual = await vi.importActual<typeof import('../services/authCartOrderApi')>(
    '../services/authCartOrderApi'
  );
  return {
    ...actual,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
    logoutUser: vi.fn().mockResolvedValue({ success: true }),
    fetchCurrentUser: vi.fn(),
    fetchServerCart: vi.fn(),
    fetchServerOrders: vi.fn().mockResolvedValue([]),
    mergeServerCart: vi.fn(),
  };
});

vi.mock('../services/notificationApi', async () => {
  const actual = await vi.importActual<typeof import('../services/notificationApi')>(
    '../services/notificationApi'
  );
  return {
    ...actual,
    fetchNotifications: vi.fn().mockResolvedValue({ items: [], unreadCount: 0 }),
  };
});

vi.mock('../services/wishlistApi', async () => {
  const actual = await vi.importActual<typeof import('../services/wishlistApi')>(
    '../services/wishlistApi'
  );
  return {
    ...actual,
    fetchWishlist: vi.fn().mockResolvedValue({
      items: [],
      savedProductIds: [],
      total: 0,
    }),
  };
});

function MergeHarness() {
  const {
    cartItems,
    cartCount,
    cartSyncing,
    cartSyncError,
    addToCart,
    loginWithBackend,
    registerWithBackend,
    retryCartMerge,
    session,
  } = useMarketplace();

  return (
    <div>
      <span data-testid="role">{session.role}</span>
      <span data-testid="count">{cartCount}</span>
      <span data-testid="syncing">{String(Boolean(cartSyncing))}</span>
      <span data-testid="sync-error">{cartSyncError ?? ''}</span>
      <ul data-testid="items">
        {cartItems.map((item) => (
          <li key={`${item.productId}-${item.variant ?? 'default'}`}>
            {item.slug}:{item.quantity}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => addToCart(CATALOG_PRODUCTS[0], 2)}>
        Add Guest Item
      </button>
      <button
        type="button"
        onClick={() => void loginWithBackend('buyer@nexcart.demo', 'Password123!')}
      >
        Login
      </button>
      <button
        type="button"
        onClick={() =>
          void registerWithBackend('New Buyer', 'newbuyer@nexcart.demo', 'Password123!')
        }
      >
        Register
      </button>
      <button type="button" onClick={() => void retryCartMerge?.()}>
        Retry Merge
      </button>
    </div>
  );
}

describe('Task 12 — Guest Cart Merge & Reconciliation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.mocked(apiContract.isLiveCatalogEnabled).mockReturnValue(true);
    vi.mocked(notificationApi.fetchNotifications).mockResolvedValue({
      items: [],
      unreadCount: 0,
    });
    vi.mocked(wishlistApi.fetchWishlist).mockResolvedValue({
      items: [],
      savedProductIds: [],
      total: 0,
    });
    vi.mocked(authCartOrderApi.fetchServerOrders).mockResolvedValue([]);
  });

  it('merges guest cart on login, clears guest storage, and refreshes server items', async () => {
    vi.mocked(authCartOrderApi.loginUser).mockResolvedValue({
      user: { id: 'u1', name: 'Buyer', email: 'buyer@nexcart.demo', role: 'customer' },
      token: 'jwt-login-1',
    });
    vi.mocked(authCartOrderApi.mergeServerCart).mockResolvedValue({
      items: [
        {
          productId: 'p-1',
          slug: 'studio-wireless-headphones',
          title: 'Studio Wireless Headphones',
          sellerName: 'Klang Audio',
          unitPriceUsd: 249,
          quantity: 3,
          maxStock: 10,
        },
      ],
      itemCount: 3,
      subtotalUsd: 747,
      notices: [],
    });

    render(
      <MemoryRouter>
        <MarketplaceProvider>
          <MergeHarness />
        </MarketplaceProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Guest Item' }));
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(window.localStorage.getItem('nexcart.guest.cart.v1')).toContain(
      'studio-wireless-headphones'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    await waitFor(() =>
      expect(authCartOrderApi.mergeServerCart).toHaveBeenCalledWith(
        'jwt-login-1',
        [
          {
            productId: 'studio-wireless-headphones',
            quantity: 2,
            variant: CATALOG_PRODUCTS[0].variants?.[0],
          },
        ],
        expect.stringMatching(/^merge-/)
      )
    );

    expect(screen.getByTestId('count')).toHaveTextContent('3');
    expect(window.localStorage.getItem('nexcart.guest.cart.v1')).toBeNull();
    expect(authCartOrderApi.fetchServerCart).not.toHaveBeenCalled();
  });

  it('merges guest cart on registration', async () => {
    vi.mocked(authCartOrderApi.registerUser).mockResolvedValue({
      user: { id: 'u2', name: 'New Buyer', email: 'newbuyer@nexcart.demo', role: 'customer' },
      token: 'jwt-reg-1',
    });
    vi.mocked(authCartOrderApi.mergeServerCart).mockResolvedValue({
      items: [
        {
          productId: 'p-1',
          slug: 'studio-wireless-headphones',
          title: 'Studio Wireless Headphones',
          sellerName: 'Klang Audio',
          unitPriceUsd: 249,
          quantity: 2,
          maxStock: 10,
        },
      ],
      itemCount: 2,
      subtotalUsd: 498,
      notices: [],
    });

    render(
      <MemoryRouter>
        <MarketplaceProvider>
          <MergeHarness />
        </MarketplaceProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Guest Item' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    await waitFor(() =>
      expect(authCartOrderApi.mergeServerCart).toHaveBeenCalledTimes(1)
    );
    expect(screen.getByTestId('role')).toHaveTextContent('customer');
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(window.localStorage.getItem('nexcart.guest.cart.v1')).toBeNull();
  });

  it('preserves guest cart on merge failure and retries with the same idempotencyKey', async () => {
    vi.mocked(authCartOrderApi.loginUser).mockResolvedValue({
      user: { id: 'u1', name: 'Buyer', email: 'buyer@nexcart.demo', role: 'customer' },
      token: 'jwt-login-retry',
    });
    vi.mocked(authCartOrderApi.mergeServerCart)
      .mockRejectedValueOnce(new Error('Network timeout during cart merge'))
      .mockResolvedValueOnce({
        items: [
          {
            productId: 'p-1',
            slug: 'studio-wireless-headphones',
            title: 'Studio Wireless Headphones',
            sellerName: 'Klang Audio',
            unitPriceUsd: 249,
            quantity: 2,
            maxStock: 10,
          },
        ],
        itemCount: 2,
        subtotalUsd: 498,
        notices: [],
      });

    render(
      <MemoryRouter>
        <MarketplaceProvider>
          <MergeHarness />
        </MarketplaceProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add Guest Item' }));
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    await waitFor(() =>
      expect(screen.getByTestId('sync-error')).toHaveTextContent(
        'Network timeout during cart merge'
      )
    );
    // Guest items & storage preserved on failure
    expect(screen.getByTestId('count')).toHaveTextContent('2');
    expect(window.localStorage.getItem('nexcart.guest.cart.v1')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry Merge' }));

    await waitFor(() =>
      expect(authCartOrderApi.mergeServerCart).toHaveBeenCalledTimes(2)
    );

    const firstKey = vi.mocked(authCartOrderApi.mergeServerCart).mock.calls[0][2];
    const secondKey = vi.mocked(authCartOrderApi.mergeServerCart).mock.calls[1][2];
    expect(firstKey).toBeTruthy();
    expect(secondKey).toBe(firstKey);
    expect(screen.getByTestId('sync-error')).toHaveTextContent('');
    expect(window.localStorage.getItem('nexcart.guest.cart.v1')).toBeNull();
  });
});
