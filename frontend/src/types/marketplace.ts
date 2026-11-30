import type { CurrencyCode } from './storefront';

export type DemoRole =
  | 'guest'
  | 'customer'
  | 'seller_pending'
  | 'seller_approved'
  | 'admin';

export interface DemoUserSession {
  role: DemoRole;
  name: string;
  email: string;
  sellerStatus?: 'pending' | 'approved';
}

export interface CartReconciliationNotice {
  productId: string;
  title: string;
  type: 'price_changed' | 'stock_clamped' | 'removed_unavailable';
  message: string;
  previousPriceUsd?: number;
  newPriceUsd?: number;
  previousQuantity?: number;
  newQuantity?: number;
}

export interface CartLineItem {
  productId: string;
  slug: string;
  title: string;
  sellerName: string;
  unitPriceUsd: number;
  quantity: number;
  maxStock: number;
  imageUrl?: string;
  variant?: string;
  priceChangedNotice?: boolean;
}

export type OrderStatus = 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';

export interface OrderLineSnapshot {
  productId: string;
  slug?: string;
  title: string;
  sellerName: string;
  unitPriceUsd: number;
  quantity: number;
  lineStatus?: OrderStatus;
  variant?: string;
  imageUrl?: string;
}

export interface DemoOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  paymentMode: 'DEMO_UNPAID';
  currency: CurrencyCode;
  subtotalUsd: number;
  shippingUsd: number;
  totalUsd: number;
  shippingAddress: {
    fullName: string;
    email?: string;
    street: string;
    city: string;
    postalCode?: string;
    country: string;
  };
  items: OrderLineSnapshot[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  kind: 'order' | 'seller' | 'system';
  entityType?: 'Order' | 'SellerProfile' | 'Product' | 'System';
  entityId?: string;
  orderNumber?: string;
}

export interface ToastMessage {
  id: string;
  variant: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message?: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entity: string;
  timestamp: string;
  status: 'recorded' | 'flagged';
}
