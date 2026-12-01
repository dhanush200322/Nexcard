export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export type StorefrontViewState = 'ready' | 'loading' | 'empty' | 'error';

export type CategoryIconKey = 'tech' | 'home' | 'audio' | 'desk';

export type ProductVisualKind = 'headphones' | 'lamp' | 'pourover' | 'deskpad' | 'spotlight';

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  parentId?: string | null;
  itemCount: number;
  verified: boolean;
  icon: CategoryIconKey;
  imageUrl?: string;
  subtitle?: string;
}

export interface ProductReviewItem {
  id: string;
  author: string;
  rating: number;
  date: string;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
}

export interface ProductItem {
  id: string;
  slug: string;
  sku?: string;
  title: string;
  sellerName: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualKind: ProductVisualKind;
  visualTag: string;
  imageUrl?: string;
  galleryUrls?: string[];
  description?: string;
  rating?: number;
  reviewCount?: number;
  variants?: string[];
  featured?: boolean;
  releaseOrder?: number;
  specs?: Array<{ label: string; value: string }>;
  shippingNote?: string;
  reviews?: ProductReviewItem[];
}

export interface SpotlightItem {
  sellerName: string;
  verified: boolean;
  title: string;
  slug?: string;
  priceUsd: number;
  inStock: boolean;
  visualKind: ProductVisualKind;
  imageUrl?: string;
}

export interface SellerShowcaseItem {
  id: string;
  name: string;
  specialty: string;
  location: string;
  productCount: number;
  rating: number;
  previewImageUrl: string;
  fallbackKind: ProductVisualKind;
}

export interface GuaranteeItem {
  id: string;
  title: string;
  description: string;
}
