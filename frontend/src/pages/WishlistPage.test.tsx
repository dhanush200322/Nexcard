import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductCard } from '../components/storefront/ProductCard';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import type { WishlistItemDto } from '../services/wishlistApi';
import { WishlistPage } from './WishlistPage';

const openAuthModalMock = vi.fn();
const refreshWishlistMock = vi.fn().mockResolvedValue(undefined);
const removeFromWishlistMock = vi.fn().mockResolvedValue(undefined);
const toggleWishlistMock = vi.fn().mockResolvedValue(undefined);
const addToCartMock = vi.fn();

let mockState = {
  authToken: 'customer-token' as string | null,
  session: { role: 'customer', name: 'Alex Buyer', email: 'alex@nexcart.demo' },
  currency: 'USD' as const,
  setCurrency: vi.fn(),
  cartItems: [],
  cartCount: 0,
  cartSubtotalUsd: 0,
  addToCart: addToCartMock,
  updateCartQuantity: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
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
  openAuthModal: openAuthModalMock,
  closeAuthModal: vi.fn(),
  wishlistItems: [] as WishlistItemDto[],
  wishlistCount: 0,
  wishlistLoading: false,
  wishlistError: null as string | null,
  isProductSaved: (id: string) => id === CATALOG_PRODUCTS[0].id,
  isWishlistPending: () => false,
  toggleWishlist: toggleWishlistMock,
  removeFromWishlist: removeFromWishlistMock,
  refreshWishlist: refreshWishlistMock,
  formatPrice: (usd: number) => `$${usd.toFixed(2)}`,
};

vi.mock('../context/useMarketplace', () => ({
  useMarketplace: () => mockState,
}));

const SAVED_ITEM: WishlistItemDto = {
  id: 'wl-1',
  productId: 'prod-1',
  slug: 'studio-wireless-headphones',
  title: 'Studio Wireless Headphones',
  sellerName: 'Klang Audio',
  categorySlug: 'audio-studio',
  priceUsd: 249,
  stock: 10,
  visualKind: 'headphones',
  visualTag: 'AUDIO',
  imageUrl: '/images/products/prod-01-headphones.png',
  variants: ['Matte Black'],
  status: 'active',
  available: true,
  savedAt: '2026-01-01T00:00:00.000Z',
};

describe('WishlistPage & ProductCard Wishlist Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState = {
      ...mockState,
      authToken: 'customer-token',
      wishlistItems: [SAVED_ITEM],
      wishlistCount: 1,
      wishlistLoading: false,
      wishlistError: null,
    };
  });

  it('renders guest sign-in prompt when unauthenticated', () => {
    mockState.authToken = null;
    render(
      <MemoryRouter>
        <WishlistPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Sign in to view your saved items')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Save & View Wishlist/i }));
    expect(openAuthModalMock).toHaveBeenCalledTimes(1);
  });

  it('renders loading, empty, and error states cleanly', () => {
    mockState.wishlistLoading = true;
    const { rerender } = render(
      <MemoryRouter>
        <WishlistPage />
      </MemoryRouter>
    );
    expect(screen.getByLabelText('Loading featured products')).toBeInTheDocument();

    mockState.wishlistLoading = false;
    mockState.wishlistError = 'Failed to fetch wishlist';
    rerender(
      <MemoryRouter>
        <WishlistPage />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refreshWishlistMock).toHaveBeenCalled();

    mockState.wishlistError = null;
    mockState.wishlistItems = [];
    rerender(
      <MemoryRouter>
        <WishlistPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Your wishlist is empty')).toBeInTheDocument();
  });

  it('renders saved items, supports Add to Cart and Remove, and handles unavailable items', () => {
    mockState.wishlistItems = [
      SAVED_ITEM,
      {
        ...SAVED_ITEM,
        id: 'wl-2',
        productId: 'prod-archived',
        title: 'Archived Desk Lamp',
        available: false,
        status: 'archived',
        stock: 0,
      },
    ];
    render(
      <MemoryRouter>
        <WishlistPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Studio Wireless Headphones')).toBeInTheDocument();
    expect(screen.getByText('$249.00')).toBeInTheDocument();
    expect(screen.getByText('Archived Desk Lamp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Listing Unavailable' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Add to Cart' }));
    expect(addToCartMock).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Studio Wireless Headphones from wishlist' })
    );
    expect(removeFromWishlistMock).toHaveBeenCalledWith('prod-1');
  });

  it('renders saved/unsaved heart state on ProductCard and triggers toggleWishlist', () => {
    render(
      <MemoryRouter>
        <ProductCard
          product={CATALOG_PRODUCTS[0]}
          currency="USD"
          onAddToCart={vi.fn()}
        />
        <ProductCard
          product={CATALOG_PRODUCTS[1]}
          currency="USD"
          onAddToCart={vi.fn()}
        />
      </MemoryRouter>
    );

    const savedBtn = screen.getByRole('button', {
      name: `Remove ${CATALOG_PRODUCTS[0].title} from wishlist`,
    });
    expect(savedBtn).toHaveAttribute('aria-pressed', 'true');

    const unsavedBtn = screen.getByRole('button', {
      name: `Save ${CATALOG_PRODUCTS[1].title} to wishlist`,
    });
    expect(unsavedBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(unsavedBtn);
    expect(toggleWishlistMock).toHaveBeenCalledWith(CATALOG_PRODUCTS[1]);
  });
});
