import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../../context/useMarketplace';
import { Badge, Button, Input, Modal } from '../ui';
import { AuthCredentialsForm, type AuthFormMode } from './AuthCredentialsForm';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const {
    session,
    authToken,
    authLoading,
    loginWithBackend,
    registerWithBackend,
    logoutWithBackend,
    deleteAccountWithBackend,
  } = useMarketplace();

  const [tab, setTab] = useState<AuthFormMode>('login');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmPhrase, setDeleteConfirmPhrase] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function resetForm() {
    setPrivacyOpen(false);
    setDeletePassword('');
    setDeleteConfirmPhrase('');
    setDeleteError(null);
  }

  async function handleSignOut() {
    await logoutWithBackend();
    resetForm();
    onClose();
  }

  async function handleDeleteAccount(e: FormEvent) {
    e.preventDefault();
    setDeleteError(null);

    if (!deletePassword) {
      setDeleteError('Enter your current password to confirm account deletion.');
      return;
    }

    if (deleteConfirmPhrase.trim() !== 'DELETE') {
      setDeleteError('Type DELETE in all caps to confirm account deletion.');
      return;
    }

    if (!deleteAccountWithBackend) {
      setDeleteError('Account deletion is unavailable in this environment.');
      return;
    }

    try {
      await deleteAccountWithBackend(deletePassword, 'DELETE');
      resetForm();
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete account right now.'
      );
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={authToken ? 'Customer Account' : 'Sign In to NexCart'}
    >
      {authToken ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>{session.name}</p>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                {session.email}
              </p>
            </div>
            <Badge variant="success">Authenticated</Badge>
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
            Your shopping cart, wishlist, and order history are synced with your NexCart customer account.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <Link to="/seller" onClick={onClose} className="nc-btn nc-btn-sm nc-btn-secondary">
              Seller Workspace
            </Link>
            {session.role === 'admin' && (
              <Link to="/admin" onClick={onClose} className="nc-btn nc-btn-sm nc-btn-secondary">
                Admin Moderation
              </Link>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPrivacyOpen((prev) => !prev);
                setDeleteError(null);
              }}
            >
              {privacyOpen ? 'Hide Privacy Controls' : 'Privacy & Delete Account'}
            </Button>
          </div>

          {privacyOpen && (
            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--nc-radius-md, 10px)',
                border: '1px solid var(--nc-border)',
                backgroundColor: 'var(--nc-page-bg)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <strong style={{ fontSize: '14px', color: 'var(--nc-text-primary)' }}>
                Privacy &amp; Account Deletion
              </strong>
              {session.role === 'admin' ? (
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                  Administrator accounts cannot be self-deleted. Use another administrator
                  account to manage platform roles.
                </p>
              ) : (
                <form
                  onSubmit={(e) => void handleDeleteAccount(e)}
                  style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                  noValidate
                >
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                    Deleting your account immediately ends all active sessions, removes your
                    saved wishlist, cart, and notifications, and anonymizes your profile.
                    Past order records remain preserved in anonymized form for
                    historical and seller fulfillment integrity.
                  </p>
                  {deleteError && (
                    <div
                      role="alert"
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--nc-error-bg, #fef2f2)',
                        border: '1px solid var(--nc-error)',
                        color: 'var(--nc-error)',
                        fontSize: '13px',
                      }}
                    >
                      {deleteError}
                    </div>
                  )}
                  <Input
                    label="Current Password"
                    type="password"
                    autoComplete="current-password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                  />
                  <Input
                    label="Type DELETE to confirm"
                    value={deleteConfirmPhrase}
                    onChange={(e) => setDeleteConfirmPhrase(e.target.value)}
                    placeholder="DELETE"
                    required
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setPrivacyOpen(false);
                        setDeletePassword('');
                        setDeleteConfirmPhrase('');
                        setDeleteError(null);
                      }}
                      disabled={authLoading}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="danger"
                      size="sm"
                      loading={authLoading}
                    >
                      Delete My Account
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={authLoading}
              onClick={() => void handleSignOut()}
            >
              Sign Out
            </Button>
          </div>
        </div>
      ) : (
        <AuthCredentialsForm
          mode={tab}
          onModeChange={setTab}
          loading={authLoading}
          onLogin={loginWithBackend}
          onRegister={registerWithBackend}
          onSuccess={() => {
            resetForm();
            onClose();
          }}
          onForgotPasswordClick={onClose}
          onPageLinkClick={onClose}
        />
      )}
    </Modal>
  );
}
