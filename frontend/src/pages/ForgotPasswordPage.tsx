import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthModal } from '../components/layout/AuthModal';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { Badge, Button, Card, Input } from '../components/ui';
import { requestPasswordReset } from '../services/authCartOrderApi';
import './PasswordResetPages.css';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await requestPasswordReset(trimmed);
      setSuccessMsg(
        response.message ||
          'If an account with that email exists, password reset instructions have been prepared.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to process your password reset request right now.'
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
            <h1 className="nc-auth-recovery-title">Forgot your password?</h1>
            <p className="nc-auth-recovery-subtitle">
              Enter the email address associated with your NexCart account. If an account exists,
              password reset instructions will be prepared with a short-lived single-use link.
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="nc-auth-recovery-alert nc-auth-recovery-alert--error">
              {errorMsg}
            </div>
          )}

          {successMsg ? (
            <div
              role="status"
              aria-live="polite"
              className="nc-auth-recovery-alert nc-auth-recovery-alert--success"
            >
              {successMsg}
            </div>
          ) : (
            <form
              className="nc-auth-recovery-form"
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
            >
              <Input
                label="Email Address"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
              <div className="nc-auth-recovery-actions">
                <Button type="submit" variant="primary" size="md" loading={submitting}>
                  {submitting ? 'Submitting...' : 'Request Password Reset'}
                </Button>
              </div>
            </form>
          )}

          <div className="nc-auth-recovery-links">
            <button
              type="button"
              className="nc-auth-recovery-link"
              onClick={() => setAuthModalOpen(true)}
            >
              Back to Sign In
            </button>
            <Link to="/catalog" className="nc-auth-recovery-link">
              Return to Catalog
            </Link>
          </div>
        </Card>
      </main>
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </StorefrontShell>
  );
}
