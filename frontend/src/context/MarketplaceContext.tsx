import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { formatMoney } from '../data/mockStorefront';
import {
  INITIAL_DEMO_CART,
  INITIAL_DEMO_ORDERS,
  INITIAL_NOTIFICATIONS,
} from '../data/mockWorkspace';
import type {
  AppNotification,
  CartLineItem,
  DemoOrder,
  DemoRole,
  DemoUserSession,
  ToastMessage,
} from '../types/marketplace';
import type { CurrencyCode, ProductItem } from '../types/storefront';
import { MarketplaceContext } from './useMarketplace';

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

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [session, setSession] = useState<DemoUserSession>(ROLE_DEFAULTS.customer);
  const [cartItems, setCartItems] = useState<CartLineItem[]>(INITIAL_DEMO_CART);
  const [orders, setOrders] = useState<DemoOrder[]>(INITIAL_DEMO_ORDERS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

      const chosenVariant = variant ?? product.variants?.[0];
      setCartItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.productId === product.id && item.variant === chosenVariant
        );
        if (existingIndex >= 0) {
          return prev.map((item, idx) =>
            idx === existingIndex
              ? {
                  ...item,
                  quantity: Math.min(item.maxStock, item.quantity + Math.max(1, quantity)),
                }
              : item
          );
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

      pushToast({
        variant: 'success',
        title: 'Added to Demo Cart',
        message: `${product.title} (${formatMoney(product.priceUsd, currency)} ${currency}) added.`,
      });
    },
    [currency, pushToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number, variant?: string) => {
      setCartItems((prev) =>
        prev.map((item) => {
          const matches =
            item.productId === productId &&
            (variant === undefined || item.variant === variant);
          return matches
            ? { ...item, quantity: Math.max(1, Math.min(item.maxStock, quantity)) }
            : item;
        })
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, variant?: string) => {
    setCartItems((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            (variant === undefined || item.variant === variant)
          )
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const placeDemoOrder = useCallback(
    (shippingAddress: DemoOrder['shippingAddress']): DemoOrder | null => {
      if (cartItems.length === 0) return null;
      const subtotalUsd = cartItems.reduce(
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
        items: cartItems.map((item) => ({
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
      setCartItems([]);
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
    [cartItems, currency, orders.length, pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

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

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      formatPrice,
      session,
      switchDemoRole,
      signInDemo,
      signOutDemo,
      cartItems,
      cartCount,
      cartSubtotalUsd,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      orders,
      placeDemoOrder,
      notifications,
      unreadNotificationCount,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      currency,
      formatPrice,
      session,
      switchDemoRole,
      signInDemo,
      signOutDemo,
      cartItems,
      cartCount,
      cartSubtotalUsd,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      orders,
      placeDemoOrder,
      notifications,
      unreadNotificationCount,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return (
    <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>
  );
}
