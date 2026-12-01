import { useState, type ReactNode } from 'react';
import { useMarketplace } from '../../context/useMarketplace';
import { AuthModal } from './AuthModal';
import { CategoryNav } from './CategoryNav';
import { DemoCartDrawer } from './DemoCartDrawer';
import { Footer } from './Footer';
import { Header } from './Header';
import { MarketBar } from './MarketBar';
import { NotificationsDrawer } from './NotificationsDrawer';

interface StorefrontShellProps {
  searchQuery?: string;
  onSearchSubmit: (query: string) => void;
  activeCategory?: string;
  onSelectCategory?: (slug: string) => void;
  showCategoryNav?: boolean;
  headerDisabled?: boolean;
  children: ReactNode;
}

export function StorefrontShell({
  searchQuery = '',
  onSearchSubmit,
  activeCategory = 'all',
  onSelectCategory,
  showCategoryNav = true,
  headerDisabled = false,
  children,
}: StorefrontShellProps) {
  const {
    currency,
    setCurrency,
    cartItems,
    cartCount,
    cartSubtotalUsd,
    cartNotices,
    cartSyncing,
    cartSyncError,
    retryCartMerge,
    dismissCartNotice,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    session,
    notifications,
    unreadNotificationCount,
    notificationsLoading,
    notificationsError,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    wishlistCount,
    authModalOpen,
    openAuthModal,
    closeAuthModal,
  } = useMarketplace();

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  return (
    <div id="top" className="nc-app-shell">
      <MarketBar currency={currency} onCurrencyChange={setCurrency} />
      <Header
        searchQuery={searchQuery}
        onSearchSubmit={onSearchSubmit}
        demoCartCount={cartCount}
        wishlistCount={wishlistCount}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        onOpenAuthModal={openAuthModal}
        onOpenNotificationsDrawer={() => setNotificationsOpen(true)}
        unreadNotifications={unreadNotificationCount}
        activeUserLabel={session.role === 'guest' ? 'Sign In' : session.name}
        disabled={headerDisabled}
      />
      {showCategoryNav && onSelectCategory && (
        <CategoryNav
          activeCategory={activeCategory}
          onSelectCategory={onSelectCategory}
        />
      )}

      <main className="nc-container nc-main-content">{children}</main>

      <Footer onSelectCategory={onSelectCategory} />

      <DemoCartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        items={cartItems}
        currency={currency}
        subtotalUsd={cartSubtotalUsd}
        notices={cartNotices}
        syncing={cartSyncing}
        syncError={cartSyncError}
        onRetryMerge={retryCartMerge}
        onDismissNotice={dismissCartNotice}
        onUpdateQuantity={updateCartQuantity}
        onRemoveItem={removeFromCart}
        onClearCart={clearCart}
      />

      <AuthModal
        open={authModalOpen}
        onClose={closeAuthModal}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        unreadCount={unreadNotificationCount}
        loading={notificationsLoading}
        error={notificationsError}
        onRetry={() => void refreshNotifications()}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
      />
    </div>
  );
}
