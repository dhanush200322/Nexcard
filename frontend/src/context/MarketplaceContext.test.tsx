import { fireEvent, render, screen } from '@testing-library/react';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import { MarketplaceProvider } from './MarketplaceContext';
import { useMarketplace } from './useMarketplace';

function ContextHarness() {
  const {
    currency,
    setCurrency,
    formatPrice,
    cartCount,
    addToCart,
    updateCartQuantity,
    orders,
    placeDemoOrder,
    session,
    switchDemoRole,
    unreadNotificationCount,
    markAllNotificationsRead,
  } = useMarketplace();

  return (
    <div>
      <span data-testid="currency">{currency}</span>
      <span data-testid="price">{formatPrice(100)}</span>
      <span data-testid="cart-count">{cartCount}</span>
      <span data-testid="orders-count">{orders.length}</span>
      <span data-testid="role">{session.role}</span>
      <span data-testid="unread">{unreadNotificationCount}</span>

      <button type="button" onClick={() => setCurrency('EUR')}>
        Set EUR
      </button>
      <button type="button" onClick={() => addToCart(CATALOG_PRODUCTS[1], 2)}>
        Add Mic
      </button>
      <button type="button" onClick={() => addToCart(CATALOG_PRODUCTS[11], 1)}>
        Add OutOfStock
      </button>
      <button type="button" onClick={() => updateCartQuantity('prod-headphones', 5)}>
        Bump Headphones
      </button>
      <button
        type="button"
        onClick={() =>
          placeDemoOrder({
            fullName: 'Test Buyer',
            street: '101 Main St',
            city: 'Austin',
            country: 'USA',
          })
        }
      >
        Place Demo Order
      </button>
      <button type="button" onClick={() => switchDemoRole('seller_approved')}>
        Switch Seller
      </button>
      <button type="button" onClick={markAllNotificationsRead}>
        Read All
      </button>
    </div>
  );
}

describe('MarketplaceContext & 12-Product Catalog (Step 1)', () => {
  it('exposes 12 catalog products mapped to /images/products/*', () => {
    expect(CATALOG_PRODUCTS).toHaveLength(12);
    for (const p of CATALOG_PRODUCTS) {
      expect(p.imageUrl).toMatch(/^\/images\/products\/prod-\d{2}-.+\.png$/);
    }
  });

  it('handles currency, bounded cart, unpaid demo order snapshot, role, and notifications', () => {
    render(
      <MarketplaceProvider>
        <ContextHarness />
      </MarketplaceProvider>
    );

    expect(screen.getByTestId('currency')).toHaveTextContent('USD');
    expect(screen.getByTestId('price')).toHaveTextContent('$100.00');
    expect(screen.getByTestId('cart-count')).toHaveTextContent('2');
    expect(screen.getByTestId('orders-count')).toHaveTextContent('1');
    expect(screen.getByTestId('unread')).toHaveTextContent('1');

    fireEvent.click(screen.getByText('Set EUR'));
    expect(screen.getByTestId('price')).toHaveTextContent('€92.00');

    fireEvent.click(screen.getByText('Add Mic'));
    expect(screen.getByTestId('cart-count')).toHaveTextContent('4');

    // Out-of-stock item should not increment cart
    fireEvent.click(screen.getByText('Add OutOfStock'));
    expect(screen.getByTestId('cart-count')).toHaveTextContent('4');

    fireEvent.click(screen.getByText('Bump Headphones'));
    expect(screen.getByTestId('cart-count')).toHaveTextContent('8');

    fireEvent.click(screen.getByText('Place Demo Order'));
    expect(screen.getByTestId('cart-count')).toHaveTextContent('0');
    expect(screen.getByTestId('orders-count')).toHaveTextContent('2');
    expect(screen.getByTestId('unread')).toHaveTextContent('2');

    fireEvent.click(screen.getByText('Read All'));
    expect(screen.getByTestId('unread')).toHaveTextContent('0');

    fireEvent.click(screen.getByText('Switch Seller'));
    expect(screen.getByTestId('role')).toHaveTextContent('seller_approved');
  });
});
