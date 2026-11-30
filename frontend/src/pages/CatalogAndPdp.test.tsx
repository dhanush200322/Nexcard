import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MarketplaceProvider } from '../context/MarketplaceContext';
import { CatalogPage } from './CatalogPage';
import { HomePage } from './HomePage';
import { OrdersPage } from './OrdersPage';
import { ProductDetailPage } from './ProductDetailPage';

function renderWithRoutes(initialRoute: string) {
  return render(
    <MarketplaceProvider>
      <MemoryRouter
        initialEntries={[initialRoute]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/orders" element={<OrdersPage />} />
        </Routes>
      </MemoryRouter>
    </MarketplaceProvider>
  );
}

describe('SCR-02 Catalog Listing, SCR-03 Product Detail & Orders Navigation', () => {
  it('renders SCR-02 catalog with 12 products, pagination, filters, and sorting', () => {
    renderWithRoutes('/catalog');

    expect(screen.getByRole('heading', { name: /marketplace catalog/i })).toBeInTheDocument();
    expect(screen.getByText(/showing 1–6 of 12 curated products/i)).toBeInTheDocument();

    // Sort low to high -> $42.00 item first on page 1
    fireEvent.change(screen.getByLabelText(/sort products/i), {
      target: { value: 'price_asc' },
    });
    expect(screen.getByText('Matte Stoneware Espresso Duo')).toBeInTheDocument();

    // Filter by price preset Under $75 (active pressed state + removable chip)
    const under75Btn = screen.getByRole('button', { name: /under \$75/i });
    fireEvent.click(under75Btn);
    expect(under75Btn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/4 curated products/i)).toBeInTheDocument();

    // Remove individual price filter chip restores 12 products
    fireEvent.click(screen.getByRole('button', { name: /remove price range filter/i }));
    expect(screen.getByText(/showing 1–6 of 12 curated products/i)).toBeInTheDocument();

    // Re-apply preset then Clear all filters
    fireEvent.click(screen.getByRole('button', { name: /under \$75/i }));
    expect(screen.getByText(/4 curated products/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /clear all filters/i })[0]);
    expect(screen.getByText(/showing 1–6 of 12 curated products/i)).toBeInTheDocument();
  });

  it('supports SCR-02 loading and error states with retry recovery', () => {
    renderWithRoutes('/catalog');

    fireEvent.click(screen.getByRole('button', { name: /^loading$/i }));
    expect(screen.getByLabelText(/loading featured products/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/unable to load featured products/i);

    fireEvent.click(screen.getByRole('button', { name: /retry request/i }));
    expect(screen.getByText(/showing 1–6 of 12 curated products/i)).toBeInTheDocument();
  });

  it('renders SCR-03 product detail with variants, bounded quantity, specs, and add-to-cart', () => {
    vi.useFakeTimers();
    renderWithRoutes('/products/studio-wireless-headphones');

    expect(
      screen.getByRole('heading', { name: /studio wireless headphones/i })
    ).toBeInTheDocument();
    expect(screen.getByText('SKU: KA-SWH-01')).toBeInTheDocument();
    expect(screen.getByText('40mm Beryllium Dynamic')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /related studio pieces/i })).toBeInTheDocument();

    // Select variant and increment quantity
    fireEvent.click(screen.getByRole('button', { name: 'Charcoal Slate' }));
    fireEvent.click(screen.getByLabelText('Increase quantity'));
    expect(screen.getByTestId('pdp-qty-value')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: /add to cart — \$498\.00/i }));
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByText('Demo Cart (4)')).toBeInTheDocument();
    expect(screen.getByText(/2 × studio wireless headphones \(charcoal slate\) added/i)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('blocks add-to-cart for out-of-stock products and handles unknown slugs', () => {
    renderWithRoutes('/products/felt-aluminum-desk-organizer');
    expect(
      screen.getByRole('button', { name: /currently unavailable — out of stock/i })
    ).toBeDisabled();

    renderWithRoutes('/products/unknown-item');
    expect(screen.getByText(/product not found or unavailable/i)).toBeInTheDocument();
  });

  it('navigates to the Orders screen when clicking Orders in Header', () => {
    renderWithRoutes('/');

    const ordersLinks = screen.getAllByRole('link', { name: /^orders$/i });
    fireEvent.click(ordersLinks[0]);

    expect(screen.getByRole('heading', { name: /your demo orders/i })).toBeInTheDocument();
    expect(screen.getByText('NC-DEMO-1042')).toBeInTheDocument();
    expect(screen.getByText('DEMO / UNPAID')).toBeInTheDocument();
  });
});
