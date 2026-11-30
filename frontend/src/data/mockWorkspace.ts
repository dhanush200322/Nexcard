import type { AppNotification, AuditLogEntry, CartLineItem, DemoOrder } from '../types/marketplace';

export const INITIAL_DEMO_CART: CartLineItem[] = [
  {
    productId: 'prod-headphones',
    slug: 'studio-wireless-headphones',
    title: 'Studio Wireless Headphones',
    sellerName: 'Klang Audio',
    unitPriceUsd: 249,
    quantity: 1,
    maxStock: 18,
    imageUrl: '/images/products/prod-01-headphones.png',
    variant: 'Forest Matte',
  },
  {
    productId: 'prod-deskpad',
    slug: 'merino-wool-desk-pad',
    title: 'Merino Wool Desk Pad',
    sellerName: 'Nordic Desk',
    unitPriceUsd: 68,
    quantity: 1,
    maxStock: 22,
    imageUrl: '/images/products/prod-10-wool-deskmat.png',
    variant: '900×400mm Pine',
  },
];

export const INITIAL_DEMO_ORDERS: DemoOrder[] = [
  {
    id: 'ord-demo-1042',
    orderNumber: 'NC-DEMO-1042',
    createdAt: '2026-11-28T14:20:00Z',
    status: 'Shipped',
    paymentMode: 'DEMO_UNPAID',
    currency: 'USD',
    subtotalUsd: 202,
    shippingUsd: 0,
    totalUsd: 202,
    shippingAddress: {
      fullName: 'Aarav Mehta',
      street: '420 Market Street, Suite 4B',
      city: 'San Francisco',
      country: 'United States',
    },
    items: [
      {
        productId: 'prod-lamp',
        title: 'Ergonomic Task Lamp',
        sellerName: 'Atelier Light',
        unitPriceUsd: 128,
        quantity: 1,
        variant: 'Deep Pine',
        imageUrl: '/images/products/prod-04-task-lamp.png',
      },
      {
        productId: 'prod-pourover',
        title: 'Ceramic Pour-Over Set',
        sellerName: 'Kyoto Craft',
        unitPriceUsd: 74,
        quantity: 1,
        variant: 'Matte Chalk',
        imageUrl: '/images/products/prod-07-pourover-set.png',
      },
    ],
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Order NC-DEMO-1042 Shipped',
    message: 'Atelier Light marked Ergonomic Task Lamp as shipped in demo tracking.',
    createdAt: '2 hours ago',
    read: false,
    kind: 'order',
  },
  {
    id: 'notif-2',
    title: 'Demo Checkout Reminder',
    message: 'Live payments remain disabled for MVP v1.3. Orders record immutable demo snapshots.',
    createdAt: '1 day ago',
    read: true,
    kind: 'system',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    actor: 'admin@nexcart.demo',
    action: 'seller.approve',
    entity: 'SellerProfile: Nordic Desk Studio',
    timestamp: '2026-11-29 09:14 UTC',
    status: 'recorded',
  },
  {
    id: 'aud-2',
    actor: 'admin@nexcart.demo',
    action: 'product.status.update',
    entity: 'Product: Ceramic Pour-Over Set',
    timestamp: '2026-11-29 11:42 UTC',
    status: 'recorded',
  },
];
