import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { MarketplaceProvider } from '../context/MarketplaceContext';
import { SignInPage, SignUpPage } from './AuthPages';
import { DemoCheckoutPage } from './DemoCheckoutPage';
import { ProductDetailPage } from './ProductDetailPage';

describe('Phase 1 Frontend Upgrade — Auth UI & Buy Now', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('renders SignInPage and SignUpPage with password visibility toggle, Remember Me, and validation', async () => {
    render(
      <MarketplaceProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<SignInPage />} />
            <Route path="/register" element={<SignUpPage />} />
          </Routes>
        </MemoryRouter>
      </MarketplaceProvider>
    );

    expect(screen.getByText(/Welcome back to NexCart/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Remember my email on this device/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password'
    );

    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passwordInput.type).toBe('password');

    // Validation on invalid email
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'invalid-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email address/i);

    // Switch to Create Account
    fireEvent.click(screen.getByRole('tab', { name: /Create Account/i }));
    await waitFor(() => {
      expect(screen.getByText(/Join NexCart for curated studio goods/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    });
  });

  it('supports direct Buy Now from ProductDetailPage to DemoCheckoutPage without requiring cart add', async () => {
    render(
      <MarketplaceProvider>
        <MemoryRouter initialEntries={['/products/studio-wireless-headphones']}>
          <Routes>
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/checkout" element={<DemoCheckoutPage />} />
          </Routes>
        </MemoryRouter>
      </MarketplaceProvider>
    );

    expect(
      await screen.findByRole('heading', { name: 'Studio Wireless Headphones' })
    ).toBeInTheDocument();

    // Increase quantity to 2 and click Buy Now
    fireEvent.click(screen.getByRole('button', { name: /Increase quantity/i }));
    fireEvent.click(screen.getByRole('button', { name: /Buy Now —/i }));

    expect(await screen.findByText('Direct Buy Now')).toBeInTheDocument();
    expect(screen.getByText(/Items \(2\)/i)).toBeInTheDocument();

    // Fill shipping details and place demo order
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Buy Now Tester' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'buynow@nexcart.demo' },
    });
    fireEvent.change(screen.getByLabelText(/Street Address/i), {
      target: { value: '123 Studio Way' },
    });
    fireEvent.change(screen.getByLabelText(/^City$/i), {
      target: { value: 'Seattle' },
    });
    fireEvent.change(screen.getByLabelText(/Postal Code/i), {
      target: { value: '98101' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Review Demo Order/i }));
    expect(await screen.findByText(/Review Demo Order/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Qty 2/i).length).toBeGreaterThanOrEqual(2);
  });
});
