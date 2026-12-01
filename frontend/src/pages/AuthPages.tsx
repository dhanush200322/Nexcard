import { ArrowLeft, LockKeyhole, PackageCheck, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuthCredentialsForm,
  type AuthFormMode,
} from '../components/layout/AuthCredentialsForm';
import { ThemeSelector } from '../components/layout/ThemeSelector';
import { Badge, Button, Card } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import './AuthPages.css';

function getSafeReturnTo(raw: string | null): string {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}

interface AuthSplitPageProps {
  initialMode: AuthFormMode;
}

function AuthSplitPage({ initialMode }: AuthSplitPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    session,
    authToken,
    authLoading,
    loginWithBackend,
    registerWithBackend,
    logoutWithBackend,
  } = useMarketplace();

  const returnTo = getSafeReturnTo(searchParams.get('returnTo'));

  function handleModeChange(nextMode: AuthFormMode) {
    const targetPath = nextMode === 'login' ? '/login' : '/register';
    const qs = searchParams.get('returnTo')
      ? `?returnTo=${encodeURIComponent(returnTo)}`
      : '';
    navigate(`${targetPath}${qs}`);
  }

  return (
    <div className="nc-auth-page">
      <header className="nc-auth-page-topbar">
        <Link to="/" className="nc-brand" aria-label="NexCart Home">
          <span className="nc-logo-mark" aria-hidden="true">
            N
          </span>
          <span className="nc-brand-text">
            <span className="nc-brand-name">NexCart</span>
            <span className="nc-brand-sub">Global Marketplace</span>
          </span>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <ThemeSelector />
          <Link to="/catalog" className="nc-auth-inline-link">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ArrowLeft size={14} aria-hidden="true" />
              Browse Catalog
            </span>
          </Link>
        </div>
      </header>

      <main className="nc-auth-page-grid">
        <section className="nc-auth-brand-panel" aria-label="NexCart marketplace highlights">
          <div>
            <span className="nc-auth-brand-pill">Verified Independent Studios</span>
            <h1 className="nc-auth-brand-heading" style={{ marginTop: '14px' }}>
              {initialMode === 'login'
                ? 'Welcome back to NexCart.'
                : 'Join NexCart for curated studio goods.'}
            </h1>
            <p className="nc-auth-brand-copy">
              Access your synced cart, saved wishlist, real-time order updates, and verified-buyer reviews across desktop and mobile.
            </p>
          </div>

          <ul className="nc-auth-trust-list">
            <li className="nc-auth-trust-item">
              <ShieldCheck size={18} aria-hidden="true" />
              <div>
                <strong>Verified Maker Network</strong>
                Every seller passes administrative verification before listing products.
              </div>
            </li>
            <li className="nc-auth-trust-item">
              <PackageCheck size={18} aria-hidden="true" />
              <div>
                <strong>Server-Validated Checkout</strong>
                Pricing, stock, and order snapshots are validated directly in MongoDB.
              </div>
            </li>
            <li className="nc-auth-trust-item">
              <LockKeyhole size={18} aria-hidden="true" />
              <div>
                <strong>Privacy &amp; Session Controls</strong>
                Token-versioned sessions, password reset protection, and self-service account deletion.
              </div>
            </li>
          </ul>
        </section>

        <Card className="nc-auth-card-panel" padding="lg">
          {authToken ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <h2 className="nc-auth-card-title">{session.name}</h2>
                  <p className="nc-auth-card-subtitle">{session.email}</p>
                </div>
                <Badge variant="success">Signed In</Badge>
              </div>
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
                You are already signed in to NexCart. Continue shopping or manage your orders.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <Button variant="primary" onClick={() => navigate(returnTo)}>
                  Continue to Storefront
                </Button>
                <Button variant="secondary" onClick={() => navigate('/orders')}>
                  View Orders
                </Button>
                <Button
                  variant="ghost"
                  loading={authLoading}
                  onClick={() => void logoutWithBackend()}
                >
                  Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="nc-auth-card-header">
                <h2 className="nc-auth-card-title">
                  {initialMode === 'login' ? 'Sign in to your account' : 'Create your account'}
                </h2>
                <p className="nc-auth-card-subtitle">
                  {initialMode === 'login'
                    ? 'Enter your credentials to sync your cart, wishlist, and orders.'
                    : 'Register in seconds — any guest cart items will merge automatically.'}
                </p>
              </div>

              <AuthCredentialsForm
                mode={initialMode}
                onModeChange={handleModeChange}
                loading={authLoading}
                onLogin={loginWithBackend}
                onRegister={registerWithBackend}
                onSuccess={() => navigate(returnTo)}
                showPageLinks
              />
            </>
          )}
        </Card>
      </main>
    </div>
  );
}

export function SignInPage() {
  return <AuthSplitPage initialMode="login" />;
}

export function SignUpPage() {
  return <AuthSplitPage initialMode="register" />;
}
