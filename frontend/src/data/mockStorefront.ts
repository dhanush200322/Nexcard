import type {
  CategoryItem,
  CurrencyCode,
  GuaranteeItem,
  ProductItem,
  SellerShowcaseItem,
  SpotlightItem,
} from '../types/storefront';
import { CATALOG_PRODUCTS } from './mockCatalog';

/**
 * Isolated MVP demo data layer.
 * Replace with /api/v1/categories and /api/v1/products calls once backend is connected.
 */
export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; rateFromUsd: number; label: string }
> = {
  USD: { symbol: '$', rateFromUsd: 1, label: 'USD $' },
  EUR: { symbol: '€', rateFromUsd: 0.92, label: 'EUR €' },
  GBP: { symbol: '£', rateFromUsd: 0.79, label: 'GBP £' },
};

export function formatMoney(amountUsd: number, currency: CurrencyCode): string {
  const cfg = CURRENCY_CONFIG[currency];
  const converted = (amountUsd * cfg.rateFromUsd).toFixed(2);
  return `${cfg.symbol}${converted}`;
}

export function formatPaymentStatus(paymentMode?: string): string {
  if (!paymentMode || paymentMode === 'DEMO_UNPAID') {
    return 'Payment Pending';
  }
  return paymentMode;
}

export const NAV_CATEGORIES: Array<{ slug: string; label: string }> = [
  { slug: 'all', label: 'All Categories' },
  { slug: 'electronics-tech', label: 'Electronics & Tech' },
  { slug: 'home-living', label: 'Home & Living' },
  { slug: 'audio-studio', label: 'Audio & Studio' },
  { slug: 'workstation-gear', label: 'Workstation Gear' },
  { slug: 'apparel', label: 'Apparel' },
  { slug: 'accessories', label: 'Accessories' },
  { slug: 'eco-essentials', label: 'Eco Essentials' },
];

export const FEATURED_CATEGORIES: CategoryItem[] = [
  {
    id: 'cat-tech',
    slug: 'electronics-tech',
    name: 'Electronics & Tech',
    subtitle: 'Architectural lighting & desk hardware',
    itemCount: 142,
    verified: true,
    icon: 'tech',
    imageUrl: '/images/products/prod-04-task-lamp.png',
  },
  {
    id: 'cat-home',
    slug: 'home-living',
    name: 'Home & Living',
    subtitle: 'Handcrafted ceramics & organic textiles',
    itemCount: 98,
    verified: true,
    icon: 'home',
    imageUrl: '/images/products/prod-07-pourover-set.png',
  },
  {
    id: 'cat-audio',
    slug: 'audio-studio',
    name: 'Audio & Studio',
    subtitle: 'Reference acoustics & studio capture',
    itemCount: 64,
    verified: true,
    icon: 'audio',
    imageUrl: '/images/products/prod-01-headphones.png',
  },
  {
    id: 'cat-desk',
    slug: 'workstation-gear',
    name: 'Workstation Gear',
    subtitle: 'Merino mats, risers & modular trays',
    itemCount: 85,
    verified: true,
    icon: 'desk',
    imageUrl: '/images/products/prod-10-wool-deskmat.png',
  },
];

export const FEATURED_PRODUCTS: ProductItem[] = CATALOG_PRODUCTS.filter((p) => p.featured);

export const NEW_ARRIVAL_PRODUCTS: ProductItem[] = CATALOG_PRODUCTS.filter((p) => !p.featured);

export const SELLER_SPOTLIGHT: SpotlightItem = {
  sellerName: 'Nordic Desk Studio',
  verified: true,
  title: 'Merino Wool Acoustic Desk Mat',
  priceUsd: 68,
  inStock: true,
  visualKind: 'spotlight',
  imageUrl: '/images/products/prod-10-wool-deskmat.png',
};

export const VERIFIED_SELLERS: SellerShowcaseItem[] = [
  {
    id: 'sel-nordic',
    name: 'Nordic Desk Studio',
    specialty: 'Acoustic wool & solid walnut workspace craft',
    location: 'Copenhagen, DK',
    productCount: 14,
    rating: 4.9,
    previewImageUrl: '/images/products/prod-10-wool-deskmat.png',
    fallbackKind: 'deskpad',
  },
  {
    id: 'sel-klang',
    name: 'Klang Audio',
    specialty: 'Precision studio headphones & USB microphones',
    location: 'Berlin, DE',
    productCount: 9,
    rating: 4.9,
    previewImageUrl: '/images/products/prod-01-headphones.png',
    fallbackKind: 'headphones',
  },
  {
    id: 'sel-kyoto',
    name: 'Kyoto Craft',
    specialty: 'Wheel-thrown stoneware & pour-over vessels',
    location: 'Kyoto, JP',
    productCount: 18,
    rating: 4.8,
    previewImageUrl: '/images/products/prod-07-pourover-set.png',
    fallbackKind: 'pourover',
  },
  {
    id: 'sel-atelier',
    name: 'Atelier Light',
    specialty: 'Architectural task lamps & anodized docks',
    location: 'Zurich, CH',
    productCount: 11,
    rating: 4.8,
    previewImageUrl: '/images/products/prod-04-task-lamp.png',
    fallbackKind: 'lamp',
  },
];

export const MARKETPLACE_GUARANTEES: GuaranteeItem[] = [
  {
    id: 'g-verified',
    title: 'Verified Sellers',
    description: 'Every seller application is reviewed and approved before publishing.',
  },
  {
    id: 'g-pricing',
    title: 'Transparent Stock & Pricing',
    description: 'Live inventory checks and server-validated totals in your cart.',
  },
  {
    id: 'g-demo',
    title: 'Transparent Order Checkout',
    description: 'Orders record locked purchase-time pricing with no online charge.',
  },
];
