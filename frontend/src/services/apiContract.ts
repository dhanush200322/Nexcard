/**
 * API Service Boundary (NexCart Implementation-Ready Master Documentation v1.3, Section 11).
 * Catalog and category reads integrate with the Express API via `VITE_API_BASE_URL`;
 * demo cart and unpaid demo orders remain isolated in `MarketplaceContext` for MVP.
 * Never store MongoDB credentials or secrets in `VITE_` environment variables.
 */
export const DATA_SOURCE_MODE = 'api-catalog-hybrid' as const;

const DEFAULT_API_BASE_URL = 'http://localhost:5000/api/v1';

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  const raw = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, '');
}

export function buildApiUrl(endpointPath: string): string {
  const base = getApiBaseUrl();
  if (base.endsWith('/api/v1') && endpointPath.startsWith('/api/v1')) {
    return `${base}${endpointPath.slice('/api/v1'.length)}`;
  }
  if (base.endsWith('/api') && endpointPath.startsWith('/api/v1')) {
    return `${base}${endpointPath.slice('/api'.length)}`;
  }
  if (base.endsWith('/api') && endpointPath.startsWith('/api')) {
    return `${base}${endpointPath.slice('/api'.length)}`;
  }
  return `${base}${endpointPath}`;
}

export function resolveMediaUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/')) {
    try {
      const origin = new URL(getApiBaseUrl()).origin;
      return `${origin}${trimmed}`;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export function isLiveCatalogEnabled(): boolean {
  return (
    import.meta.env.MODE !== 'test' &&
    import.meta.env.VITE_APP_MODE !== 'demo-mock'
  );
}

export const API_ENDPOINTS = {
  health: '/api/v1/health',
  auth: {
    register: '/api/v1/auth/register',
    login: '/api/v1/auth/login',
    logout: '/api/v1/auth/logout',
    forgotPassword: '/api/v1/auth/forgot-password',
    resetPassword: '/api/v1/auth/reset-password',
    me: '/api/v1/auth/me',
  },
  catalog: {
    categories: '/api/v1/categories',
    products: '/api/v1/products',
    productBySlug: (slug: string) => `/api/v1/products/${encodeURIComponent(slug)}`,
  },
  cart: {
    base: '/api/v1/cart',
    merge: '/api/v1/cart/merge',
  },
  orders: {
    demoCheckout: '/api/v1/orders/demo',
    list: '/api/v1/orders',
    detail: (id: string) => `/api/v1/orders/${id}`,
  },
  seller: {
    products: '/api/v1/seller/products',
    uploadProductImage: '/api/v1/seller/uploads/product-image',
  },
  wishlist: {
    base: '/api/v1/wishlist',
    item: (productId: string) => `/api/v1/wishlist/${encodeURIComponent(productId)}`,
    check: (productId: string) => `/api/v1/wishlist/check/${encodeURIComponent(productId)}`,
  },
  reviews: {
    list: (productId: string) => `/api/v1/products/${encodeURIComponent(productId)}/reviews`,
    eligibility: (productId: string) =>
      `/api/v1/products/${encodeURIComponent(productId)}/reviews/eligibility`,
    item: (reviewId: string) => `/api/v1/reviews/${encodeURIComponent(reviewId)}`,
  },
  admin: {
    moderateProductStatus: (id: string) => `/api/v1/admin/products/${id}/status`,
    users: '/api/v1/admin/users',
    userStatus: (id: string) => `/api/v1/admin/users/${encodeURIComponent(id)}/status`,
    orders: '/api/v1/admin/orders',
    orderDetail: (id: string) => `/api/v1/admin/orders/${encodeURIComponent(id)}`,
    reviews: '/api/v1/admin/reviews',
    reviewStatus: (id: string) => `/api/v1/admin/reviews/${encodeURIComponent(id)}/status`,
    categories: '/api/v1/admin/categories',
    categoryById: (id: string) => `/api/v1/admin/categories/${encodeURIComponent(id)}`,
  },
} as const;
