import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthModal } from '../components/layout/AuthModal';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { Badge, Button, Card, Input } from '../components/ui';
import { confirmPasswordReset } from '../services/authCartOrderApi';
import './PasswordResetPages.css';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const hasValidTokenFormat = token.length >= 32;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!hasValidTokenFormat) {
      setErrorMsg('This password reset link is missing or invalid. Please request a new one.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    if (password.length > 128) {
      setErrorMsg('Password must be 128 characters or fewer.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await confirmPasswordReset({ token, password });
      setSuccessMsg(
        response.message ||
          'Password has been reset successfully. Please sign in with your new password.'
      );
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'This password reset token is invalid or has expired.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StorefrontShell
      showCategoryNav={false}
      onSearchSubmit={(query) =>
        navigate(query ? `/catalog?q=${encodeURIComponent(query)}` : '/catalog')
      }
    >
      <main className="nc-auth-recovery-main">
        <Card className="nc-auth-recovery-card" padding="lg">
          <div className="nc-auth-recovery-header">
            <Badge variant="neutral">Account Security</Badge>
            <h1 className="nc-auth-recovery-title">Set a new password</h1>
            <p className="nc-auth-recovery-subtitle">
              Choose a strong password of at least 8 characters. Resetting your password will
              sign out all existing sessions.
            </p>
          </div>

          {!hasValidTokenFormat && !successMsg && (
            <div role="alert" className="nc-auth-recovery-alert nc-auth-recovery-alert--error">
              This password reset link is missing or invalid. Request a new password reset link
              to continue.
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="nc-auth-recovery-alert nc-auth-recovery-alert--error">
              {errorMsg}
            </div>
          )}

          {successMsg ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div
                role="status"
                aria-live="polite"
                className="nc-auth-recovery-alert nc-auth-recovery-alert--success"
              >
                {successMsg}
              </div>
              <div>
                <Button type="button" variant="primary" onClick={() => setAuthModalOpen(true)}>
                  Sign In with New Password
                </Button>
              </div>
            </div>
          ) : (
            hasValidTokenFormat && (
              <form
                className="nc-auth-recovery-form"
                onSubmit={(e) => void handleSubmit(e)}
                noValidate
              >
                <Input
                  label="New Password"
                  type="password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />
                <div className="nc-auth-recovery-actions">
                  <Button type="submit" variant="primary" size="md" loading={submitting}>
                    {submitting ? 'Resetting Password...' : 'Reset Password'}
                  </Button>
                </div>
              </form>
            )
          )}

          <div className="nc-auth-recovery-links">
            <Link to="/forgot-password" className="nc-auth-recovery-link">
              Request a new reset link
            </Link>
            <button
              type="button"
              className="nc-auth-recovery-link"
              onClick={() => setAuthModalOpen(true)}
            >
              Back to Sign In
            </button>
          </div>
        </Card>
      </main>
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </StorefrontShell>
  );
}
