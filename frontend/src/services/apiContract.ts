/**
 * API Service Boundary (NexCart Implementation-Ready Master Documentation v1.3, Section 11).
 * Frontend currently operates in isolated demo mode (`DATA_SOURCE_MODE = 'demo-mock'`).
 * Do not connect directly to MongoDB from the browser; integrate via Express API when backend is ready.
 */
export const DATA_SOURCE_MODE = 'demo-mock' as const;

export const API_ENDPOINTS = {
  auth: {
    register: '/api/v1/auth/register',
    login: '/api/v1/auth/login',
    logout: '/api/v1/auth/logout',
  },
  catalog: {
    categories: '/api/v1/categories',
    products: '/api/v1/products',
    productBySlug: (slug: string) => `/api/v1/products/${slug}`,
  },
  cart: {
    base: '/api/v1/cart',
  },
  orders: {
    demoCheckout: '/api/v1/orders/demo',
    list: '/api/v1/orders',
    detail: (id: string) => `/api/v1/orders/${id}`,
  },
  seller: {
    products: '/api/v1/seller/products',
  },
  admin: {
    moderateProductStatus: (id: string) => `/api/v1/admin/products/${id}/status`,
  },
} as const;
