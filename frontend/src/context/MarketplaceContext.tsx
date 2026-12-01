import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import { formatMoney } from '../data/mockStorefront';
import {
  INITIAL_DEMO_CART,
  INITIAL_DEMO_ORDERS,
  INITIAL_NOTIFICATIONS,
} from '../data/mockWorkspace';
import { isLiveCatalogEnabled } from '../services/apiContract';
import {
  addServerCartItem,
  clearServerCart,
  createServerDemoOrder,
  deleteMyAccount,
  fetchCurrentUser,
  fetchServerCart,
  fetchServerOrders,
  loginUser,
  logoutUser,
  mergeServerCart,
  registerUser,
  removeServerCartItem,
  updateServerCartItem,
} from '../services/authCartOrderApi';
import {
  fetchNotifications,
  getSocketOrigin,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../services/notificationApi';
import {
  addWishlistItem,
  fetchWishlist,
  removeWishlistItem,
  type WishlistItemDto,
} from '../services/wishlistApi';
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
import {
  MarketplaceContext,
  type DirectCheckoutItemInput,
  type RemoteShippingAddress,
} from './useMarketplace';

const AUTH_TOKEN_STORAGE_KEY = 'nexcart_auth_token';
const GUEST_CART_STORAGE_KEY = 'nexcart.guest.cart.v1';

function readStoredGuestCart(): CartLineItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartLineItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as CartLineItem).productId === 'string' &&
        typeof (item as CartLineItem).quantity === 'number' &&
        (item as CartLineItem).quantity >= 1
    );
  } catch {
    return [];
  }
}

function writeStoredGuestCart(items: CartLineItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage errors
  }
}

const BUY_NOW_STORAGE_KEY = 'nexcart_buy_now_item';

function readStoredBuyNowItem(): CartLineItem | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(BUY_NOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CartLineItem>;
    if (!parsed || typeof parsed.productId !== 'string' || typeof parsed.quantity !== 'number') {
      return null;
    }
    return parsed as CartLineItem;
  } catch {
    return null;
  }
}

function writeStoredBuyNowItem(item: CartLineItem | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (item) {
      window.sessionStorage.setItem(BUY_NOW_STORAGE_KEY, JSON.stringify(item));
    } else {
      window.sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

const ROLE_DEFAULTS: Record<DemoRole, DemoUserSession> = {
  guest: { role: 'guest', name: 'Guest Shopper', email: '' },
  customer: { role: 'customer', name: 'Aarav Mehta', email: 'aarav@nexcart.demo' },
  seller_pending: {
    role: 'seller_pending',
    name: 'Studio Kyoto',
    email: 'kyoto@nexcart.demo',
    sellerStatus: 'pending',
  },
  seller_approved: {
    role: 'seller_approved',
    name: 'Nordic Desk Studio',
    email: 'nordic@nexcart.demo',
    sellerStatus: 'approved',
  },
  admin: { role: 'admin', name: 'Platform Moderator', email: 'admin@nexcart.demo' },
};

function initialHasToken(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const liveApi = isLiveCatalogEnabled();
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [authToken, setAuthToken] = useState<string | null>(() => {
    if (!liveApi || typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [session, setSession] = useState<DemoUserSession>(
    liveApi ? ROLE_DEFAULTS.guest : ROLE_DEFAULTS.customer
  );
  const [cartItems, setCartItems] = useState<CartLineItem[]>(() => {
    if (!liveApi) return INITIAL_DEMO_CART;
    return initialHasToken() ? [] : readStoredGuestCart();
  });
  const [cartNotices, setCartNotices] = useState<CartReconciliationNotice[]>([]);
  const [cartSyncing, setCartSyncing] = useState(false);
  const [cartSyncError, setCartSyncError] = useState<string | null>(null);
  const pendingMergeRef = useRef<{ items: CartLineItem[]; idempotencyKey: string } | null>(null);
  const cartSyncingRef = useRef(false);
  const skipNextAuthEffectRef = useRef(false);
  const [orders, setOrders] = useState<DemoOrder[]>(
    liveApi ? [] : INITIAL_DEMO_ORDERS
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(
    liveApi ? [] : INITIAL_NOTIFICATIONS
  );
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [buyNowItem, setBuyNowItem] = useState<CartLineItem | null>(() => readStoredBuyNowItem());
  const [wishlistItems, setWishlistItems] = useState<WishlistItemDto[]>([]);
  const [savedProductIds, setSavedProductIds] = useState<string[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [pendingWishlistIds, setPendingWishlistIds] = useState<string[]>([]);
  const pendingWishlistRef = useRef<Set<string>>(new Set());

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const formatPrice = useCallback(
    (amountUsd: number) => formatMoney(amountUsd, currency),
    [currency]
  );

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!liveApi || !authToken) return;
    setNotificationsLoading(true);
    setNotificationsError(null);
    try {
      const feed = await fetchNotifications(authToken, { limit: 30 });
      setNotifications(feed.items);
    } catch (err) {
      setNotificationsError(
        err instanceof Error ? err.message : 'Unable to sync notifications'
      );
    } finally {
      setNotificationsLoading(false);
    }
  }, [authToken, liveApi]);

  const mergeCartNotices = useCallback((incoming?: CartReconciliationNotice[]) => {
    if (!incoming || incoming.length === 0) return;
    setCartNotices((prev) => {
      const map = new Map<string, CartReconciliationNotice>();
      for (const n of prev) map.set(`${n.productId}:${n.type}`, n);
      for (const n of incoming) map.set(`${n.productId}:${n.type}`, n);
      return Array.from(map.values());
    });
  }, []);

  const dismissCartNotice = useCallback(
    (productId: string, type: CartReconciliationNotice['type']) => {
      setCartNotices((prev) =>
        prev.filter((n) => !(n.productId === productId && n.type === type))
      );
    },
    []
  );

  const clearCartNotices = useCallback(() => {
    setCartNotices([]);
  }, []);

  useEffect(() => {
    if (!liveApi || authToken || pendingMergeRef.current) return;
    writeStoredGuestCart(cartItems);
  }, [authToken, cartItems, liveApi]);

  const syncAccountNonCartData = useCallback(async (token: string) => {
    const [ordersRes, notifRes, wishlistRes] = await Promise.all([
      fetchServerOrders(token),
      fetchNotifications(token, { limit: 30 }).catch(() => ({
        items: [] as AppNotification[],
        unreadCount: 0,
      })),
      fetchWishlist(token, { limit: 50 }).catch(() => ({
        items: [] as WishlistItemDto[],
        savedProductIds: [] as string[],
        total: 0,
      })),
    ]);
    setOrders(ordersRes);
    setNotifications(notifRes.items);
    setWishlistItems(wishlistRes.items);
    setSavedProductIds(wishlistRes.savedProductIds);
    setWishlistError(null);
  }, []);

  const syncAccountData = useCallback(
    async (
      token: string,
      guestSnapshot: CartLineItem[] = [],
      existingMergeKey?: string
    ) => {
      if (guestSnapshot.length > 0) {
        const idempotencyKey =
          existingMergeKey ??
          `merge-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        pendingMergeRef.current = { items: guestSnapshot, idempotencyKey };
        cartSyncingRef.current = true;
        setCartSyncing(true);
        setCartSyncError(null);
        try {
          const merged = await mergeServerCart(
            token,
            guestSnapshot.map((item) => ({
              productId: item.slug || item.productId,
              quantity: item.quantity,
              variant: item.variant,
            })),
            idempotencyKey
          );
          pendingMergeRef.current = null;
          writeStoredGuestCart([]);
          setCartItems(merged.items);
          if (merged.notices && merged.notices.length > 0) {
            mergeCartNotices(merged.notices);
          }
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Unable to merge your guest cart with your account. Your guest items are preserved.';
          setCartItems(guestSnapshot);
          setCartSyncError(msg);
          pushToast({
            variant: 'error',
            title: 'Cart merge failed',
            message: 'Your guest cart items are preserved. You can retry merging in your cart.',
          });
        } finally {
          cartSyncingRef.current = false;
          setCartSyncing(false);
        }
        await syncAccountNonCartData(token);
        return;
      }

      if (pendingMergeRef.current) {
        await syncAccountNonCartData(token);
        return;
      }

      setCartSyncing(true);
      try {
        const [cartRes] = await Promise.all([
          fetchServerCart(token),
          syncAccountNonCartData(token),
        ]);
        setCartItems(cartRes.items);
        if (cartRes.notices && cartRes.notices.length > 0) {
          mergeCartNotices(cartRes.notices);
        }
      } finally {
        setCartSyncing(false);
      }
    },
    [mergeCartNotices, pushToast, syncAccountNonCartData]
  );

  const retryCartMerge = useCallback(async () => {
    if (!authToken || !pendingMergeRef.current || cartSyncingRef.current) return;
    await syncAccountData(
      authToken,
      pendingMergeRef.current.items,
      pendingMergeRef.current.idempotencyKey
    );
  }, [authToken, syncAccountData]);

  const refreshWishlist = useCallback(async () => {
    if (!authToken) {
      setWishlistItems([]);
      setSavedProductIds([]);
      setWishlistError(null);
      return;
    }
    setWishlistLoading(true);
    setWishlistError(null);
    try {
      const feed = await fetchWishlist(authToken, { limit: 50 });
      setWishlistItems(feed.items);
      setSavedProductIds(feed.savedProductIds);
    } catch (err) {
      setWishlistError(
        err instanceof Error ? err.message : 'Unable to load your wishlist'
      );
    } finally {
      setWishlistLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (!liveApi || !authToken) return;
    if (skipNextAuthEffectRef.current) {
      skipNextAuthEffectRef.current = false;
      return;
    }
    let active = true;
    setAuthLoading(true);

    fetchCurrentUser(authToken)
      .then(async ({ user }) => {
        if (!active) return;
        setSession({
          role: user.role,
          name: user.name,
          email: user.email,
        });
        const storedGuest = readStoredGuestCart();
        await syncAccountData(authToken, storedGuest);
      })
      .catch(() => {
        if (!active) return;
        setAuthToken(null);
        try {
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authToken, liveApi, syncAccountData]);

  useEffect(() => {
    if (!liveApi || !authToken) return;

    const socket = io(getSocketOrigin(), {
      auth: { token: authToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => {
      void fetchNotifications(authToken, { limit: 30 })
        .then((feed) => {
          setNotifications(feed.items);
          setNotificationsError(null);
        })
        .catch(() => undefined);
    });

    socket.on('notification:new', (incoming: AppNotification) => {
      if (!incoming?.id) return;
      setNotifications((prev) => {
        if (prev.some((item) => item.id === incoming.id)) {
          return prev;
        }
        return [incoming, ...prev];
      });
      pushToast({
        variant: 'info',
        title: incoming.title,
        message: incoming.message,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [authToken, liveApi, pushToast]);

  const loginWithBackend = useCallback(
    async (email: string, password: string) => {
      setAuthLoading(true);
      try {
        const guestSnapshot = !authToken
          ? cartItems.length > 0
            ? [...cartItems]
            : readStoredGuestCart()
          : [];
        const res = await loginUser({ email, password });
        skipNextAuthEffectRef.current = true;
        setAuthToken(res.token);
        try {
          window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, res.token);
        } catch {
          // Ignore storage errors
        }
        setSession({
          role: res.user.role,
          name: res.user.name,
          email: res.user.email,
        });
        await syncAccountData(res.token, guestSnapshot);
        pushToast({ variant: 'success', title: `Signed in as ${res.user.name}` });
      } finally {
        setAuthLoading(false);
      }
    },
    [authToken, cartItems, pushToast, syncAccountData]
  );

  const registerWithBackend = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthLoading(true);
      try {
        const guestSnapshot = !authToken
          ? cartItems.length > 0
            ? [...cartItems]
            : readStoredGuestCart()
          : [];
        const res = await registerUser({ name, email, password });
        skipNextAuthEffectRef.current = true;
        setAuthToken(res.token);
        try {
          window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, res.token);
        } catch {
          // Ignore storage errors
        }
        setSession({
          role: res.user.role,
          name: res.user.name,
          email: res.user.email,
        });
        await syncAccountData(res.token, guestSnapshot);
        pushToast({ variant: 'success', title: `Account created for ${res.user.name}` });
      } finally {
        setAuthLoading(false);
      }
    },
    [authToken, cartItems, pushToast, syncAccountData]
  );

  const logoutWithBackend = useCallback(async () => {
    setAuthLoading(true);
    try {
      await logoutUser(authToken).catch(() => undefined);
      pendingMergeRef.current = null;
      setCartSyncError(null);
      setCartSyncing(false);
      writeStoredGuestCart([]);
      setAuthToken(null);
      try {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setSession(liveApi ? ROLE_DEFAULTS.guest : ROLE_DEFAULTS.customer);
      setCartItems(liveApi ? [] : INITIAL_DEMO_CART);
      setCartNotices([]);
      setOrders(liveApi ? [] : INITIAL_DEMO_ORDERS);
      setNotifications(liveApi ? [] : INITIAL_NOTIFICATIONS);
      setNotificationsError(null);
      setWishlistItems([]);
      setSavedProductIds([]);
      setWishlistError(null);
      pushToast({ variant: 'info', title: 'Signed out of account' });
    } finally {
      setAuthLoading(false);
    }
  }, [authToken, liveApi, pushToast]);

  const deleteAccountWithBackend = useCallback(
    async (password: string, confirmPhrase: 'DELETE') => {
      if (!authToken) {
        throw new Error('Authentication required');
      }
      setAuthLoading(true);
      try {
        const res = await deleteMyAccount(authToken, { password, confirmPhrase });
        pendingMergeRef.current = null;
        setCartSyncError(null);
        setCartSyncing(false);
        writeStoredGuestCart([]);
        setAuthToken(null);
        try {
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
        setSession(liveApi ? ROLE_DEFAULTS.guest : ROLE_DEFAULTS.customer);
        setCartItems(liveApi ? [] : INITIAL_DEMO_CART);
        setCartNotices([]);
        setOrders(liveApi ? [] : INITIAL_DEMO_ORDERS);
        setNotifications(liveApi ? [] : INITIAL_NOTIFICATIONS);
        setNotificationsError(null);
        setWishlistItems([]);
        setSavedProductIds([]);
        setWishlistError(null);
        pushToast({
          variant: 'success',
          title:
            res.data.ordersPreservedCount > 0
              ? `Account deleted and anonymized (${res.data.ordersPreservedCount} order record(s) preserved)`
              : 'Account deleted and anonymized',
        });
        return { ordersPreservedCount: res.data.ordersPreservedCount };
      } finally {
        setAuthLoading(false);
      }
    },
    [authToken, liveApi, pushToast]
  );

  const switchDemoRole = useCallback(
    (role: DemoRole) => {
      setSession(ROLE_DEFAULTS[role]);
      pushToast({
        variant: 'info',
        title: `Switched demo role to ${ROLE_DEFAULTS[role].name}`,
      });
    },
    [pushToast]
  );

  const signInDemo = useCallback(
    (name: string, email: string, role: DemoRole = 'customer') => {
      setSession({
        role,
        name,
        email,
        sellerStatus:
          role === 'seller_pending'
            ? 'pending'
            : role === 'seller_approved'
              ? 'approved'
              : undefined,
      });
      pushToast({ variant: 'success', title: `Signed in as ${name}` });
    },
    [pushToast]
  );

  const signOutDemo = useCallback(() => {
    setSession(ROLE_DEFAULTS.guest);
    pushToast({ variant: 'info', title: 'Signed out of demo session' });
  }, [pushToast]);

  const addToCart = useCallback(
    (product: ProductItem, quantity = 1, variant?: string) => {
      if (product.stock <= 0) {
        pushToast({
          variant: 'warning',
          title: 'Item unavailable',
          message: `${product.title} is currently out of stock.`,
        });
        return;
      }

      if (authToken) {
        const chosenVariant = variant ?? product.variants?.[0];
        void addServerCartItem(authToken, {
          productId: product.slug || product.id,
          quantity,
          variant: chosenVariant,
        })
          .then((res) => {
            setCartItems(res.items);
            mergeCartNotices(res.notices);
          })
          .catch((err: unknown) => {
            pushToast({
              variant: 'error',
              title: 'Could not update cart',
              message: err instanceof Error ? err.message : 'Cart sync failed',
            });
          });
        return;
      }

      const chosenVariant = variant ?? product.variants?.[0];
      setCartItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.productId === product.id && item.variant === chosenVariant
        );

        if (existingIndex >= 0) {
          const updated = [...prev];
          const existing = updated[existingIndex];
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          updated[existingIndex] = {
            ...existing,
            quantity: nextQty,
            maxStock: product.stock,
          };
          return updated;
        }

        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            title: product.title,
            sellerName: product.sellerName,
            unitPriceUsd: product.priceUsd,
            quantity: Math.min(product.stock, Math.max(1, quantity)),
            maxStock: product.stock,
            imageUrl: product.imageUrl,
            variant: chosenVariant,
          },
        ];
      });
    },
    [authToken, mergeCartNotices, pushToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number, variant?: string) => {
      if (authToken) {
        void updateServerCartItem(authToken, productId, { quantity, variant })
          .then((res) => {
            setCartItems(res.items);
            mergeCartNotices(res.notices);
          })
          .catch((err: unknown) => {
            pushToast({
              variant: 'error',
              title: 'Could not update quantity',
              message: err instanceof Error ? err.message : 'Cart update failed',
            });
          });
        return;
      }

      setCartItems((prev) =>
        prev
          .map((item) => {
            if (
              item.productId !== productId ||
              (variant !== undefined && item.variant !== variant)
            ) {
              return item;
            }
            const bounded = Math.max(0, Math.min(item.maxStock, quantity));
            return { ...item, quantity: bounded };
          })
          .filter((item) => item.quantity > 0)
      );
    },
    [authToken, mergeCartNotices, pushToast]
  );

  const removeFromCart = useCallback(
    (productId: string, variant?: string) => {
      if (authToken) {
        void removeServerCartItem(authToken, productId, variant)
          .then((res) => {
            setCartItems(res.items);
            mergeCartNotices(res.notices);
          })
          .catch((err: unknown) => {
            pushToast({
              variant: 'error',
              title: 'Could not remove item',
              message: err instanceof Error ? err.message : 'Cart removal failed',
            });
          });
        return;
      }

      setCartItems((prev) =>
        prev.filter(
          (item) =>
            !(
              item.productId === productId &&
              (variant === undefined || item.variant === variant)
            )
        )
      );
    },
    [authToken, mergeCartNotices, pushToast]
  );

  const clearCart = useCallback(() => {
    setCartNotices([]);
    if (authToken) {
      void clearServerCart(authToken)
        .then((res) => setCartItems(res.items))
        .catch(() => setCartItems([]));
      return;
    }
    setCartItems([]);
  }, [authToken]);

  const clearBuyNow = useCallback(() => {
    setBuyNowItem(null);
    writeStoredBuyNowItem(null);
  }, []);

  const startBuyNow = useCallback(
    (product: ProductItem, quantity = 1, variant?: string): boolean => {
      if (product.stock <= 0) {
        pushToast({
          variant: 'warning',
          title: 'Product unavailable',
          message: `${product.title} is currently out of stock.`,
        });
        return false;
      }

      const boundedQty = Math.min(product.stock, Math.max(1, Math.floor(quantity)));
      const chosenVariant = variant ?? product.variants?.[0];
      const nextItem: CartLineItem = {
        productId: product.id,
        slug: product.slug,
        title: product.title,
        sellerName: product.sellerName,
        unitPriceUsd: product.priceUsd,
        quantity: boundedQty,
        maxStock: product.stock,
        imageUrl: product.imageUrl,
        variant: chosenVariant,
      };
      setBuyNowItem(nextItem);
      writeStoredBuyNowItem(nextItem);
      return true;
    },
    [pushToast]
  );

  const placeDemoOrder = useCallback(
    (
      shippingAddress: DemoOrder['shippingAddress'],
      directItem?: DirectCheckoutItemInput
    ): DemoOrder | null => {
      const sourceItems = directItem
        ? buyNowItem && buyNowItem.productId === directItem.productId
          ? [{ ...buyNowItem, quantity: directItem.quantity, variant: directItem.variant ?? buyNowItem.variant }]
          : []
        : cartItems;

      if (sourceItems.length === 0) return null;
      const subtotalUsd = sourceItems.reduce(
        (sum, item) => sum + item.unitPriceUsd * item.quantity,
        0
      );
      const orderNumber = `NC-DEMO-${1042 + orders.length}`;
      const newOrder: DemoOrder = {
        id: `ord-${Date.now()}`,
        orderNumber,
        createdAt: new Date().toISOString(),
        status: 'Placed',
        paymentMode: 'DEMO_UNPAID',
        currency,
        subtotalUsd,
        shippingUsd: 0,
        totalUsd: subtotalUsd,
        shippingAddress,
        items: sourceItems.map((item) => ({
          productId: item.productId,
          title: item.title,
          sellerName: item.sellerName,
          unitPriceUsd: item.unitPriceUsd,
          quantity: item.quantity,
          variant: item.variant,
          imageUrl: item.imageUrl,
        })),
      };

      setOrders((prev) => [newOrder, ...prev]);
      if (directItem) {
        clearBuyNow();
      } else {
        setCartItems([]);
      }
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          title: `Demo Order ${orderNumber} Placed`,
          message: 'Unpaid demo snapshot created. No live payment was processed.',
          createdAt: 'Just now',
          read: false,
          kind: 'order',
        },
        ...prev,
      ]);
      pushToast({
        variant: 'success',
        title: `Demo Order ${orderNumber} Confirmed`,
        message: 'Recorded in Demo/Unpaid mode.',
      });
      return newOrder;
    },
    [buyNowItem, cartItems, clearBuyNow, currency, orders.length, pushToast]
  );

  const placeDemoOrderRemote = useCallback(
    async (
      shippingAddress: RemoteShippingAddress,
      idempotencyKey?: string,
      directItem?: DirectCheckoutItemInput
    ): Promise<DemoOrder | null> => {
      if (!authToken) return null;
      const newOrder = await createServerDemoOrder(authToken, {
        currency,
        idempotencyKey,
        ...(directItem ? { directItem } : {}),
        shippingAddress,
      });
      setOrders((prev) =>
        prev.some((existing) => existing.id === newOrder.id)
          ? prev
          : [newOrder, ...prev]
      );
      if (directItem) {
        clearBuyNow();
      } else {
        setCartItems([]);
      }
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          title: `Demo Order ${newOrder.orderNumber} Placed`,
          message: 'Unpaid demo snapshot persisted in MongoDB. No live payment was processed.',
          createdAt: 'Just now',
          read: false,
          kind: 'order',
        },
        ...prev,
      ]);
      pushToast({
        variant: 'success',
        title: `Demo Order ${newOrder.orderNumber} Confirmed`,
        message: 'Recorded in Demo/Unpaid mode.',
      });
      return newOrder;
    },
    [authToken, clearBuyNow, currency, pushToast]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      if (liveApi && authToken) {
        void markNotificationReadApi(authToken, id).catch(() => undefined);
      }
    },
    [authToken, liveApi]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (liveApi && authToken) {
      void markAllNotificationsReadApi(authToken).catch(() => undefined);
    }
  }, [authToken, liveApi]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotalUsd = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.unitPriceUsd * item.quantity, 0),
    [cartItems]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const isProductSaved = useCallback(
    (productId: string) => savedProductIds.includes(productId),
    [savedProductIds]
  );

  const isWishlistPending = useCallback(
    (productId: string) => pendingWishlistIds.includes(productId),
    [pendingWishlistIds]
  );

  const toggleWishlist = useCallback(
    async (product: { id: string; slug?: string; title: string }) => {
      if (!authToken) {
        openAuthModal();
        pushToast({
          variant: 'info',
          title: 'Sign in to save items',
          message: `Sign in to add ${product.title} to your wishlist.`,
        });
        return;
      }

      if (pendingWishlistRef.current.has(product.id)) {
        return;
      }

      pendingWishlistRef.current.add(product.id);
      setPendingWishlistIds(Array.from(pendingWishlistRef.current));
      const currentlySaved = savedProductIds.includes(product.id);

      try {
        if (currentlySaved) {
          const res = await removeWishlistItem(authToken, product.id);
          setSavedProductIds(res.savedProductIds);
          setWishlistItems((prev) =>
            prev.filter((item) => item.productId !== product.id)
          );
          pushToast({
            variant: 'info',
            title: 'Removed from Wishlist',
            message: product.title,
          });
        } else {
          const res = await addWishlistItem(authToken, product.id);
          setSavedProductIds(res.savedProductIds);
          void fetchWishlist(authToken, { limit: 50 })
            .then((feed) => setWishlistItems(feed.items))
            .catch(() => undefined);
          pushToast({
            variant: 'success',
            title: 'Saved to Wishlist',
            message: product.title,
          });
        }
      } catch (err) {
        pushToast({
          variant: 'error',
          title: 'Wishlist update failed',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      } finally {
        pendingWishlistRef.current.delete(product.id);
        setPendingWishlistIds(Array.from(pendingWishlistRef.current));
      }
    },
    [authToken, openAuthModal, pushToast, savedProductIds]
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      if (!authToken || pendingWishlistRef.current.has(productId)) return;
      pendingWishlistRef.current.add(productId);
      setPendingWishlistIds(Array.from(pendingWishlistRef.current));

      try {
        const res = await removeWishlistItem(authToken, productId);
        setSavedProductIds(res.savedProductIds);
        setWishlistItems((prev) =>
          prev.filter((item) => item.productId !== productId)
        );
        pushToast({ variant: 'info', title: 'Removed from Wishlist' });
      } catch (err) {
        pushToast({
          variant: 'error',
          title: 'Could not remove saved item',
          message: err instanceof Error ? err.message : 'Please try again.',
        });
      } finally {
        pendingWishlistRef.current.delete(productId);
        setPendingWishlistIds(Array.from(pendingWishlistRef.current));
      }
    },
    [authToken, pushToast]
  );

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      formatPrice,
      session,
      authToken,
      authLoading,
      loginWithBackend,
      registerWithBackend,
      logoutWithBackend,
      deleteAccountWithBackend,
      switchDemoRole,
      signInDemo,
      signOutDemo,
      cartItems,
      cartCount,
      cartSubtotalUsd,
      cartNotices,
      cartSyncing,
      cartSyncError,
      retryCartMerge,
      dismissCartNotice,
      clearCartNotices,
      addToCart,
      buyNowItem,
      startBuyNow,
      clearBuyNow,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      orders,
      placeDemoOrder,
      placeDemoOrderRemote,
      notifications,
      unreadNotificationCount,
      notificationsLoading,
      notificationsError,
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
      authModalOpen,
      openAuthModal,
      closeAuthModal,
      wishlistItems,
      wishlistCount: savedProductIds.length,
      wishlistLoading,
      wishlistError,
      isProductSaved,
      isWishlistPending,
      toggleWishlist,
      removeFromWishlist,
      refreshWishlist,
    }),
    [
      currency,
      formatPrice,
      session,
      authToken,
      authLoading,
      loginWithBackend,
      registerWithBackend,
      logoutWithBackend,
      deleteAccountWithBackend,
      switchDemoRole,
      signInDemo,
      signOutDemo,
      cartItems,
      cartCount,
      cartSubtotalUsd,
      cartNotices,
      cartSyncing,
      cartSyncError,
      retryCartMerge,
      dismissCartNotice,
      clearCartNotices,
      addToCart,
      buyNowItem,
      startBuyNow,
      clearBuyNow,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      orders,
      placeDemoOrder,
      placeDemoOrderRemote,
      notifications,
      unreadNotificationCount,
      notificationsLoading,
      notificationsError,
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
      authModalOpen,
      openAuthModal,
      closeAuthModal,
      wishlistItems,
      savedProductIds.length,
      wishlistLoading,
      wishlistError,
      isProductSaved,
      isWishlistPending,
      toggleWishlist,
      removeFromWishlist,
      refreshWishlist,
    ]
  );

  return (
    <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>
  );
}
