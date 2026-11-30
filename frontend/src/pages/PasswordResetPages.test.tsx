import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../services/authCartOrderApi';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

vi.mock('../context/useMarketplace', () => ({
  useMarketplace: () => ({
    authToken: null,
    session: { role: 'customer', name: 'Guest', email: '' },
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
    notificationsLoading: false,
    notificationsError: null,
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
    toasts: [],
    dismissToast: vi.fn(),
    pushToast: vi.fn(),
    formatPrice: (usd: number) => `$${usd.toFixed(2)}`,
    switchDemoRole: vi.fn(),
    authLoading: false,
    loginWithBackend: vi.fn(),
    registerWithBackend: vi.fn(),
    logoutWithBackend: vi.fn(),
    wishlistCount: 0,
  }),
}));

vi.mock('../services/authCartOrderApi', async () => {
  const actual = await vi.importActual<typeof import('../services/authCartOrderApi')>(
    '../services/authCartOrderApi'
  );
  return {
    ...actual,
    requestPasswordReset: vi.fn(),
    confirmPasswordReset: vi.fn(),
  };
});

describe('ForgotPasswordPage & ResetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates email and shows loading and non-enumerating success state on ForgotPasswordPage', async () => {
    let resolveRequest!: (value: { success: boolean; message: string }) => void;
    vi.mocked(authApi.requestPasswordReset).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Request Password Reset/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'shopper@nexcart.demo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Request Password Reset/i }));

    expect(screen.getByRole('button', { name: /Submitting/i })).toBeDisabled();

    resolveRequest({
      success: true,
      message: 'If an account with that email exists, password reset instructions have been prepared.',
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'If an account with that email exists, password reset instructions have been prepared.'
      );
    });
  });

  it('shows invalid/missing token state on ResetPasswordPage when token is missing', () => {
    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This password reset link is missing or invalid.'
    );
    expect(screen.getByRole('link', { name: /Request a new reset link/i })).toBeInTheDocument();
  });

  it('validates passwords and handles success and expired token errors on ResetPasswordPage', async () => {
    const validToken = 'a'.repeat(64);
    vi.mocked(authApi.confirmPasswordReset)
      .mockRejectedValueOnce(new Error('Password reset token is invalid or has expired'))
      .mockResolvedValueOnce({
        success: true,
        message: 'Password has been reset successfully. Please sign in with your new password.',
      });

    render(
      <MemoryRouter initialEntries={[`/reset-password?token=${validToken}`]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Password must be at least 8 characters.'
    );

    fireEvent.change(screen.getByLabelText(/^New Password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'MismatchPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.');

    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Password reset token is invalid or has expired'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Password has been reset successfully.'
      );
    });
    expect(screen.getByRole('button', { name: /Sign In with New Password/i })).toBeInTheDocument();
  });
});
