import { Bell, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../ui';
import './Header.css';

interface HeaderProps {
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  demoCartCount: number;
  wishlistCount?: number;
  onOpenCartDrawer?: () => void;
  onOpenAuthModal?: () => void;
  onOpenNotificationsDrawer?: () => void;
  unreadNotifications?: number;
  activeUserLabel?: string;
  disabled?: boolean;
}

export function Header({
  searchQuery,
  onSearchSubmit,
  demoCartCount,
  wishlistCount = 0,
  onOpenCartDrawer,
  onOpenAuthModal,
  onOpenNotificationsDrawer,
  unreadNotifications = 0,
  activeUserLabel = 'Sign In',
  disabled = false,
}: HeaderProps) {
  const [inputValue, setInputValue] = useState(searchQuery);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setInputValue(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 8);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed.length === 1) {
      setValidationError('Enter at least 2 characters to search.');
      return;
    }
    setValidationError(null);
    onSearchSubmit(trimmed);
  }

  return (
    <header className={`nc-header ${scrolled ? 'is-scrolled' : ''}`.trim()}>
      <div className="nc-container nc-header-inner">
        <div className="nc-header-top">
          <Link to="/" className="nc-brand" aria-label="NexCart Home">
            <span className="nc-logo-mark" aria-hidden="true">
              N
            </span>
            <span className="nc-brand-text">
              <span className="nc-brand-name">NexCart</span>
              <span className="nc-brand-sub">Global Marketplace</span>
            </span>
          </Link>

          <form
            className={`nc-search-form ${validationError ? 'has-error' : ''}`}
            onSubmit={handleSubmit}
            role="search"
            noValidate
          >
            <Search size={16} className="nc-search-icon" aria-hidden="true" />
            <input
              id="nc-header-search"
              name="q"
              type="search"
              className="nc-search-input"
              placeholder="Search products, categories, or verified sellers..."
              aria-label="Search products"
              aria-invalid={Boolean(validationError)}
              value={inputValue}
              disabled={disabled}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (validationError) setValidationError(null);
              }}
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={disabled}
            >
              Search
            </Button>
          </form>

          <nav className="nc-header-actions" aria-label="Primary actions">
            <Link to="/catalog" className="nc-nav-link nc-desktop-only">
              Catalog
            </Link>
            <Link to="/wishlist" className="nc-nav-link nc-desktop-only">
              <Heart size={14} aria-hidden="true" style={{ marginRight: '4px', verticalAlign: '-2px' }} />
              Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
            </Link>
            <Link to="/orders" className="nc-nav-link nc-desktop-only">
              Orders
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="nc-tablet-up nc-account-btn"
              title="Customer account sign in and management"
              onClick={onOpenAuthModal}
              disabled={disabled}
            >
              <User size={15} aria-hidden="true" />
              <span>{activeUserLabel}</span>
            </Button>
            <button
              type="button"
              className="nc-notif-btn nc-tablet-up"
              aria-label={`Notifications (${unreadNotifications} unread)`}
              title="Open notifications center"
              onClick={onOpenNotificationsDrawer}
              disabled={disabled}
            >
              <Bell size={16} aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="nc-notif-dot">{unreadNotifications}</span>
              )}
            </button>
            <Button
              variant="soft"
              size="sm"
              aria-label={`Demo Cart with ${demoCartCount} items`}
              disabled={disabled}
              onClick={onOpenCartDrawer}
            >
              <ShoppingBag size={15} aria-hidden="true" />
              <span>Demo Cart ({demoCartCount})</span>
            </Button>
            <button
              type="button"
              className="nc-btn nc-btn-secondary nc-btn-sm nc-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </nav>
        </div>

        {validationError && (
          <p className="nc-search-error" role="alert">
            {validationError}
          </p>
        )}

        {mobileMenuOpen && (
          <div className="nc-mobile-drawer" role="region" aria-label="Mobile menu">
            <Link
              to="/catalog"
              className="nc-drawer-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Catalog
            </Link>
            <Link
              to="/wishlist"
              className="nc-drawer-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
            </Link>
            <Link
              to="/orders"
              className="nc-drawer-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Orders
            </Link>
            <Link
              to="/seller"
              className="nc-btn nc-btn-secondary nc-btn-sm"
              onClick={() => setMobileMenuOpen(false)}
            >
              Sell on NexCart
            </Link>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuthModal?.();
              }}
            >
              {activeUserLabel}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenNotificationsDrawer?.();
              }}
            >
              Notifications ({unreadNotifications})
            </Button>
            <Badge variant="info">Demo Mode</Badge>
          </div>
        )}
      </div>
    </header>
  );
}
