import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MarketplaceProvider } from '../context/MarketplaceContext';
import { CartPage } from './CartPage';
import { CatalogPage } from './CatalogPage';
import { DemoCheckoutPage } from './DemoCheckoutPage';
import { HomePage } from './HomePage';
import { OrdersPage } from './OrdersPage';

function renderCartFlow(initialRoute: string) {
  return render(
    <MarketplaceProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<DemoCheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
        </Routes>
      </MemoryRouter>
    </MarketplaceProvider>
  );
}

describe('SCR-05 Cart & SCR-06 Demo Checkout Customer Journey', () => {
  it('supports quantity updates, currency conversion, item removal, and empty state on CartPage', () => {
    renderCartFlow('/cart');

    expect(screen.getByRole('heading', { name: /your shopping cart \(2\)/i })).toBeInTheDocument();
    expect(screen.getByTestId('cart-subtotal-value')).toHaveTextContent('$317.00');

    // Increase quantity of Studio Wireless Headphones ($249 -> 2x = $498 + $68 = $566.00)
    fireEvent.click(screen.getByLabelText('Increase quantity of Studio Wireless Headphones'));
    expect(screen.getByTestId('cart-subtotal-value')).toHaveTextContent('$566.00');
    expect(screen.getByText('Shopping Cart (3)')).toBeInTheDocument();

    // Switch currency to EUR
    fireEvent.click(screen.getByRole('button', { name: /EUR €/i }));
    expect(screen.getByTestId('cart-subtotal-value')).toHaveTextContent('€520.72');

    // Remove item & clear cart via confirmation modal
    fireEvent.click(screen.getByLabelText('Remove Merino Wool Desk Pad'));
    expect(screen.getByText('Shopping Cart (2)')).toBeInTheDocument();
    expect(screen.getByText(/estimated tax/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /clear cart/i }));
    expect(screen.getByRole('dialog', { name: /clear shopping cart\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /yes, clear cart/i }));

    expect(screen.getByText(/your shopping cart is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue shopping/i })).toBeInTheDocument();
  });

  it('validates checkout fields, reviews demo order, confirms unpaid order, and updates Orders', () => {
    vi.useFakeTimers();
    renderCartFlow('/checkout');

    expect(screen.getByRole('heading', { name: /checkout details/i })).toBeInTheDocument();
    expect(screen.getByText(/checkout — no online payment collected/i)).toBeInTheDocument();

    // Submit empty shipping fields -> inline validation errors
    fireEvent.click(screen.getByRole('button', { name: /review order/i }));
    expect(screen.getByText(/enter a street address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid city name/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid postal/i)).toBeInTheDocument();

    // Fill valid details and advance to Review
    fireEvent.change(screen.getByLabelText(/street address/i), {
      target: { value: '420 Market Street' },
    });
    fireEvent.change(screen.getByLabelText(/city/i), {
      target: { value: 'San Francisco' },
    });
    fireEvent.change(screen.getByLabelText(/postal code/i), {
      target: { value: '94105' },
    });

    fireEvent.click(screen.getByRole('button', { name: /review order/i }));
    expect(screen.getByRole('heading', { name: /review your order/i })).toBeInTheDocument();
    expect(screen.getByText(/final order review/i)).toBeInTheDocument();
    expect(screen.getByText(/420 market street, san francisco 94105/i)).toBeInTheDocument();

    // Submit order with no online charge
    fireEvent.click(screen.getByRole('button', { name: /submit order \(no charge\)/i }));
    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByRole('heading', { name: /order confirmed/i })).toBeInTheDocument();
    expect(screen.getByText(/nc-2026-1043/i)).toBeInTheDocument();
    expect(screen.getByText('Shopping Cart (0)')).toBeInTheDocument();

    // Navigate to Order History and verify snapshot + timeline
    fireEvent.click(screen.getByRole('button', { name: /view order history/i }));
    expect(screen.getByRole('heading', { name: /your orders/i })).toBeInTheDocument();
    expect(screen.getByText('NC-2026-1043')).toBeInTheDocument();
    expect(screen.getByText('NC-2026-1042')).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('navigates from DemoCartDrawer directly to Demo Checkout', () => {
    renderCartFlow('/');

    fireEvent.click(screen.getByRole('button', { name: /shopping cart with 2 items/i }));
    expect(screen.getByRole('dialog', { name: /shopping cart \(2\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /proceed to checkout/i }));
    expect(screen.getByRole('heading', { name: /checkout details/i })).toBeInTheDocument();
    expect(screen.getByText(/checkout — no online payment collected/i)).toBeInTheDocument();
  });
});
