import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthModal } from './AuthModal';

const deleteAccountMock = vi.fn();
const logoutMock = vi.fn();
const mockUseMarketplace = vi.fn();

vi.mock('../../context/useMarketplace', () => ({
  useMarketplace: () => mockUseMarketplace(),
}));

describe('AuthModal — Task 17 Privacy & Account Deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deleteAccountMock.mockResolvedValue({ ordersPreservedCount: 1 });
    logoutMock.mockResolvedValue(undefined);
  });

  it('validates confirmation phrase and password, handles errors, and submits deletion for customer', async () => {
    mockUseMarketplace.mockReturnValue({
      session: { role: 'customer', name: 'Alex Buyer', email: 'alex@nexcart.demo' },
      authToken: 'cust-token',
      authLoading: false,
      loginWithBackend: vi.fn(),
      registerWithBackend: vi.fn(),
      logoutWithBackend: logoutMock,
      deleteAccountWithBackend: deleteAccountMock,
    });

    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <AuthModal open onClose={onClose} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Privacy & Delete Account/i }));

    expect(
      screen.getByText(/Past demo order records remain preserved in anonymized form/i)
    ).toBeInTheDocument();

    // Missing password validation
    fireEvent.click(screen.getByRole('button', { name: /Delete My Account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Enter your current password to confirm/i
    );

    // Wrong confirmation phrase validation
    fireEvent.change(screen.getByLabelText(/Current Password/i), {
      target: { value: 'NexCartPass123!' },
    });
    fireEvent.change(screen.getByLabelText(/Type DELETE to confirm/i), {
      target: { value: 'delete' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Delete My Account/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Type DELETE in all caps/i);

    // Server error state
    deleteAccountMock.mockRejectedValueOnce(new Error('Current password is incorrect'));
    fireEvent.change(screen.getByLabelText(/Type DELETE to confirm/i), {
      target: { value: 'DELETE' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Delete My Account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Current password is incorrect');
    });

    // Successful deletion
    deleteAccountMock.mockResolvedValueOnce({ ordersPreservedCount: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Delete My Account/i }));

    await waitFor(() => {
      expect(deleteAccountMock).toHaveBeenCalledWith('NexCartPass123!', 'DELETE');
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('prevents self-deletion UI for administrator accounts', () => {
    mockUseMarketplace.mockReturnValue({
      session: { role: 'admin', name: 'Platform Admin', email: 'admin@nexcart.demo' },
      authToken: 'admin-token',
      authLoading: false,
      loginWithBackend: vi.fn(),
      registerWithBackend: vi.fn(),
      logoutWithBackend: logoutMock,
      deleteAccountWithBackend: deleteAccountMock,
    });

    render(
      <MemoryRouter>
        <AuthModal open onClose={vi.fn()} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Privacy & Delete Account/i }));
    expect(
      screen.getByText(/Administrator accounts cannot be self-deleted/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete My Account/i })).not.toBeInTheDocument();
  });
});
