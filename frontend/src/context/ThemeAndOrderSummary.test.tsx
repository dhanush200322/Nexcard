import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeSelector } from '../components/layout/ThemeSelector';
import { OrderSummaryPanel } from '../components/storefront/OrderSummaryPanel';
import { THEME_STORAGE_KEY, ThemeProvider } from './ThemeContext';

describe('Phase 2 Polish — Global Theme System & Order Summary', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('supports Light, Dark, and System modes with persistence and safe invalid fallback', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'invalid-mode-value');

    const matchMediaMock = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMediaMock);

    render(
      <ThemeProvider>
        <ThemeSelector />
      </ThemeProvider>
    );

    // Invalid stored value falls back to 'system', which resolves to 'dark' when prefers-color-scheme: dark matches
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /System/i })).toHaveAttribute('aria-pressed', 'true');

    // Manual override to Light
    fireEvent.click(screen.getByRole('button', { name: /Light/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    // Manual override to Dark
    fireEvent.click(screen.getByRole('button', { name: /Dark/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    vi.unstubAllGlobals();
  });

  it('renders structured OrderSummaryPanel with thumbnail, variant, unit price, and total', () => {
    render(
      <OrderSummaryPanel
        items={[
          {
            productId: 'p1',
            title: 'Studio Wireless Headphones',
            unitPriceUsd: 249,
            quantity: 2,
            variant: 'Forest Matte',
          },
        ]}
        totalCount={2}
        subtotalUsd={498}
        shippingUsd={0}
        totalUsd={498}
        currency="USD"
        isBuyNowMode
      />
    );

    expect(screen.getByRole('heading', { name: 'Order Summary' })).toBeInTheDocument();
    expect(screen.getByText('Direct Buy Now')).toBeInTheDocument();
    expect(screen.getByText('Studio Wireless Headphones')).toBeInTheDocument();
    expect(screen.getByText('Forest Matte')).toBeInTheDocument();
    expect(screen.getByText(/Qty 2 × \$249\.00/)).toBeInTheDocument();
    expect(screen.getByText('Items (2)')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('Total (USD)')).toBeInTheDocument();
    expect(screen.getAllByText('$498.00').length).toBeGreaterThanOrEqual(2);
  });
});
