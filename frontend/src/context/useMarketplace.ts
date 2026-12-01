import { createContext, useContext } from 'react';
import type {
  AppNotification,
  CartLineItem,
  CartReconciliationNotice,
  DemoOrder,
  DemoRole,
  DemoUserSession,
  ToastMessage,
} from '../types/marketplace';
import type { CurrencyCode, ProductItem } from '../types/storefront';
import type { WishlistItemDto } from '../services/wishlistApi';

export interface RemoteShippingAddress {
  fullName: string;
  email: string;
  street: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface DirectCheckoutItemInput {
  productId: string;
  quantity: number;
  variant?: string;
}

export interface MarketplaceContextValue {
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
  formatPrice: (amountUsd: number) => string;
  session: DemoUserSession;
  authToken: string | null;
  authLoading: boolean;
  loginWithBackend: (email: string, password: string) => Promise<void>;
  registerWithBackend: (name: string, email: string, password: string) => Promise<void>;
  logoutWithBackend: () => Promise<void>;
  deleteAccountWithBackend?: (
    password: string,
    confirmPhrase: 'DELETE'
  ) => Promise<{ ordersPreservedCount: number }>;
  switchDemoRole: (role: DemoRole) => void;
  signInDemo: (name: string, email: string, role?: DemoRole) => void;
  signOutDemo: () => void;
  cartItems: CartLineItem[];
  cartCount: number;
  cartSubtotalUsd: number;
  cartNotices: CartReconciliationNotice[];
  cartSyncing?: boolean;
  cartSyncError?: string | null;
  retryCartMerge?: () => Promise<void>;
  dismissCartNotice: (productId: string, type: CartReconciliationNotice['type']) => void;
  clearCartNotices: () => void;
  addToCart: (product: ProductItem, quantity?: number, variant?: string) => void;
  buyNowItem?: CartLineItem | null;
  startBuyNow?: (product: ProductItem, quantity?: number, variant?: string) => boolean;
  clearBuyNow?: () => void;
  updateCartQuantity: (productId: string, quantity: number, variant?: string) => void;
  removeFromCart: (productId: string, variant?: string) => void;
  clearCart: () => void;
  orders: DemoOrder[];
  placeDemoOrder: (
    shippingAddress: DemoOrder['shippingAddress'],
    directItem?: DirectCheckoutItemInput
  ) => DemoOrder | null;
  placeDemoOrderRemote: (
    shippingAddress: RemoteShippingAddress,
    idempotencyKey?: string,
    directItem?: DirectCheckoutItemInput
  ) => Promise<DemoOrder | null>;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  notificationsLoading: boolean;
  notificationsError: string | null;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  wishlistItems: WishlistItemDto[];
  wishlistCount: number;
  wishlistLoading: boolean;
  wishlistError: string | null;
  isProductSaved: (productId: string) => boolean;
  isWishlistPending: (productId: string) => boolean;
  toggleWishlist: (product: { id: string; slug?: string; title: string }) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

export const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used within a MarketplaceProvider');
  }
  return ctx;
}
