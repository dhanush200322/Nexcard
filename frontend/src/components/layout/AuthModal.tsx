import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../../context/useMarketplace';
import { Badge, Button, Input, Modal } from '../ui';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthTab = 'login' | 'register';

export function AuthModal({ open, onClose }: AuthModalProps) {
  const {
    session,
    authToken,
    authLoading,
    loginWithBackend,
    registerWithBackend,
    logoutWithBackend,
  } = useMarketplace();

  const [tab, setTab] = useState<AuthTab>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function resetForm() {
    setErrorMsg(null);
    setPassword('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (tab === 'register' && name.trim().length < 2) {
      setErrorMsg('Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (password.length < (tab === 'register' ? 8 : 1)) {
      setErrorMsg(
        tab === 'register'
          ? 'Password must be at least 8 characters.'
          : 'Password is required.'
      );
      return;
    }

    try {
      if (tab === 'login') {
        await loginWithBackend(email.trim(), password);
      } else {
        await registerWithBackend(name.trim(), email.trim(), password);
      }
      resetForm();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      );
    }
  }

  async function handleSignOut() {
    await logoutWithBackend();
    resetForm();
    onClose();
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
            Your cart and unpaid demo orders are synced with your MongoDB customer account.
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
          </div>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '8px' }} role="tablist" aria-label="Account mode">
            <Button
              type="button"
              size="sm"
              variant={tab === 'login' ? 'primary' : 'secondary'}
              onClick={() => {
                setTab('login');
                setErrorMsg(null);
              }}
            >
              Sign In
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'register' ? 'primary' : 'secondary'}
              onClick={() => {
                setTab('register');
                setErrorMsg(null);
              }}
            >
              Create Account
            </Button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--nc-radius-sm)',
                backgroundColor: '#fef2f2',
                border: '1px solid var(--nc-error)',
                color: 'var(--nc-error)',
                fontSize: '13px',
              }}
            >
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            noValidate
          >
            {tab === 'register' && (
              <Input
                label="Full Name"
                type="text"
                placeholder="Aarav Mehta"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder={tab === 'register' ? 'At least 8 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {tab === 'login' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-4px' }}>
                <Link
                  to="/forgot-password"
                  onClick={onClose}
                  style={{
                    fontSize: '13px',
                    fontWeight: 500,
                    color: 'var(--nc-accent-blue)',
                    textDecoration: 'none',
                  }}
                >
                  Forgot password?
                </Link>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
              <Button type="button" variant="secondary" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={authLoading}>
                {tab === 'login' ? 'Sign In' : 'Create Account'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}
