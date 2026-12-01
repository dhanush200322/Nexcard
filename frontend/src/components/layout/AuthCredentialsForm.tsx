import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui';
import './AuthCredentialsForm.css';

export type AuthFormMode = 'login' | 'register';

const REMEMBERED_EMAIL_KEY = 'nexcart_remembered_email';

function readRememberedEmail(): string {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

interface AuthCredentialsFormProps {
  mode: AuthFormMode;
  onModeChange: (nextMode: AuthFormMode) => void;
  loading: boolean;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  onSuccess?: () => void;
  onForgotPasswordClick?: () => void;
  showPageLinks?: boolean;
  onPageLinkClick?: () => void;
}

export function AuthCredentialsForm({
  mode,
  onModeChange,
  loading,
  onLogin,
  onRegister,
  onSuccess,
  onForgotPasswordClick,
  showPageLinks = false,
  onPageLinkClick,
}: AuthCredentialsFormProps) {
  const baseId = useId();
  const rememberedEmail = readRememberedEmail();

  const [name, setName] = useState('');
  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setShowPassword(false);
  }, [mode]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (mode === 'register' && trimmedName.length < 2) {
      setErrorMsg('Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    if (password.length < (mode === 'register' ? 8 : 1)) {
      setErrorMsg(
        mode === 'register'
          ? 'Password must be at least 8 characters.'
          : 'Password is required.'
      );
      return;
    }

    try {
      if (mode === 'login') {
        await onLogin(trimmedEmail, password);
        try {
          if (rememberMe) {
            window.localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
          } else {
            window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
          }
        } catch {
          // Ignore storage errors
        }
        setSuccessMsg('Signed in successfully.');
      } else {
        await onRegister(trimmedName, trimmedEmail, password);
        setSuccessMsg('Account created successfully.');
      }
      setPassword('');
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      );
    }
  }

  const nameInputId = `${baseId}-name`;
  const emailInputId = `${baseId}-email`;
  const passwordInputId = `${baseId}-password`;

  return (
    <div className="nc-auth-form-wrap">
      <div className="nc-auth-tabs" role="tablist" aria-label="Account mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`nc-auth-tab ${mode === 'login' ? 'is-active' : ''}`}
          onClick={() => onModeChange('login')}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={`nc-auth-tab ${mode === 'register' ? 'is-active' : ''}`}
          onClick={() => onModeChange('register')}
        >
          Create Account
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="nc-auth-alert nc-auth-alert--error">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" aria-live="polite" className="nc-auth-alert nc-auth-alert--success">
          {successMsg}
        </div>
      )}

      <form className="nc-auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        {mode === 'register' && (
          <div className="nc-auth-field">
            <label htmlFor={nameInputId} className="nc-ui-label">
              Full Name
            </label>
            <div className="nc-auth-input-wrap">
              <User size={16} className="nc-auth-input-icon" aria-hidden="true" />
              <input
                id={nameInputId}
                type="text"
                className="nc-ui-input nc-auth-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                autoComplete="name"
                required
              />
            </div>
          </div>
        )}

        <div className="nc-auth-field">
          <label htmlFor={emailInputId} className="nc-ui-label">
            Email Address
          </label>
          <div className="nc-auth-input-wrap">
            <Mail size={16} className="nc-auth-input-icon" aria-hidden="true" />
            <input
              id={emailInputId}
              type="email"
              className="nc-ui-input nc-auth-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div className="nc-auth-field">
          <div className="nc-auth-label-row">
            <label htmlFor={passwordInputId} className="nc-ui-label">
              Password
            </label>
            {mode === 'login' && (
              <Link
                to="/forgot-password"
                onClick={onForgotPasswordClick}
                className="nc-auth-inline-link"
              >
                Forgot password?
              </Link>
            )}
          </div>
          <div className="nc-auth-input-wrap">
            <Lock size={16} className="nc-auth-input-icon" aria-hidden="true" />
            <input
              id={passwordInputId}
              type={showPassword ? 'text' : 'password'}
              className="nc-ui-input nc-auth-input nc-auth-input--password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
            <button
              type="button"
              className="nc-auth-eye-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? (
                <EyeOff size={16} aria-hidden="true" />
              ) : (
                <Eye size={16} aria-hidden="true" />
              )}
            </button>
          </div>
          {mode === 'register' && (
            <span className="nc-ui-helper">Use at least 8 characters for account security.</span>
          )}
        </div>

        {mode === 'login' && (
          <label className="nc-auth-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span>Remember my email on this device</span>
          </label>
        )}

        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
          {loading
            ? mode === 'login'
              ? 'Signing in...'
              : 'Creating account...'
            : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
        </Button>
      </form>

      <div className="nc-auth-footer-switch">
        <span>
          {mode === 'login' ? 'New to NexCart?' : 'Already have an account?'}{' '}
          {showPageLinks ? (
            <Link
              to={mode === 'login' ? '/register' : '/login'}
              onClick={onPageLinkClick}
              className="nc-auth-inline-link"
            >
              {mode === 'login' ? 'Create an account' : 'Sign in instead'}
            </Link>
          ) : (
            <button
              type="button"
              className="nc-auth-inline-link nc-auth-inline-btn"
              onClick={() => onModeChange(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Create an account' : 'Sign in instead'}
            </button>
          )}
        </span>
        {!showPageLinks && (
          <Link
            to={mode === 'login' ? '/login' : '/register'}
            onClick={onPageLinkClick}
            className="nc-auth-inline-link"
          >
            Open full page &rarr;
          </Link>
        )}
      </div>
    </div>
  );
}
