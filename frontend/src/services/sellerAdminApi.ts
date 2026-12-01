import { API_ENDPOINTS, buildApiUrl } from './apiContract';
import { CatalogApiError, type PaginationMeta } from './catalogApi';

export interface SellerProfileDto {
  _id: string;
  userId: string;
  storeName: string;
  specialty: string;
  location: string;
  description?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
}

export interface SellerDashboardDto {
  sellerProfile: SellerProfileDto;
  metrics: {
    totalProducts: number;
    activeProducts: number;
    totalStockUnits: number;
    lowStockCount: number;
    assignedOrders: number;
    assignedOrderLines: number;
    demoRevenueUsd: number;
  };
}

export type SellerProductVisualKind =
  | 'headphones'
  | 'lamp'
  | 'pourover'
  | 'deskpad'
  | 'spotlight';

export interface SellerProductDto {
  _id: string;
  slug: string;
  title: string;
  sellerName: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualKind?: SellerProductVisualKind;
  visualTag: string;
  imageUrl?: string;
  galleryUrls?: string[];
  variants?: string[];
  shippingNote?: string;
  status: 'active' | 'draft' | 'archived';
  description?: string;
  updatedAt?: string;
}

export interface UploadedProductImageDto {
  imageUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export const ALLOWED_PRODUCT_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024;

export interface SellerOrderLineDto {
  productId: string;
  slug: string;
  title: string;
  unitPriceUsd: number;
  quantity: number;
  lineStatus: 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
  variant?: string;
}

export interface SellerOrderDto {
  id: string;
  orderNumber: string;
  createdAt: string;
  paymentMode: 'DEMO_UNPAID';
  currency: string;
  orderStatus: 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
  shippingDestination: { city: string; country: string };
  items: SellerOrderLineDto[];
  sellerSubtotalUsd: number;
}

export interface AdminOverviewDto {
  totalUsers: number;
  sellers: { pending: number; approved: number; rejected: number };
  products: { active: number; draft: number; archived: number };
  totalOrders: number;
  totalAuditLogs: number;
}

export interface AdminApplicationDto extends Omit<SellerProfileDto, 'userId'> {
  userId: { _id: string; name: string; email: string; role: string } | string;
}

export interface AuditLogDto {
  _id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminUserDto {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'seller_pending' | 'seller_approved' | 'admin';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderLineDto {
  productId: string;
  slug: string;
  title: string;
  sellerName: string;
  unitPriceUsd: number;
  quantity: number;
  lineStatus: 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
  variant?: string;
  imageUrl?: string;
}

export interface AdminOrderDto {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
  paymentMode: 'DEMO_UNPAID';
  currency: string;
  subtotalUsd: number;
  shippingUsd: number;
  totalUsd: number;
  customer: { id: string; name: string; email: string };
  shippingDestination: { fullName: string; city: string; country: string };
  items: AdminOrderLineDto[];
}

export interface AdminUsersPageDto {
  items: AdminUserDto[];
  pagination: PaginationMeta;
}

export interface AdminOrdersPageDto {
  items: AdminOrderDto[];
  pagination: PaginationMeta;
}

export interface AdminReviewProductDto {
  id: string;
  title: string;
  slug: string;
  rating: number;
  reviewCount: number;
}

export interface AdminReviewDto {
  id: string;
  product: AdminReviewProductDto;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: 'published' | 'hidden';
  createdAt: string;
  updatedAt: string;
}

export interface AdminReviewsPageDto {
  items: AdminReviewDto[];
  pagination: PaginationMeta;
}

async function requestAuthEnvelope<T>(
  endpointPath: string,
  token: string,
  options: RequestInit = {}
): Promise<{ data: T; pagination?: PaginationMeta }> {
  const response = await fetch(buildApiUrl(endpointPath), {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: T;
        pagination?: PaginationMeta;
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return {
    data: (payload?.data ?? payload) as T,
    pagination: payload?.pagination,
  };
}

async function requestAuthJson<T>(
  endpointPath: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(buildApiUrl(endpointPath), {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: T;
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return (payload?.data ?? payload) as T;
}

export function applyForSeller(
  token: string,
  input: { storeName: string; specialty: string; location: string; description?: string }
): Promise<SellerProfileDto> {
  return requestAuthJson<SellerProfileDto>('/api/v1/seller/apply', token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchMySellerApplication(
  token: string
): Promise<SellerProfileDto | null> {
  return requestAuthJson<SellerProfileDto | null>('/api/v1/seller/application', token);
}

export function fetchSellerDashboard(token: string): Promise<SellerDashboardDto> {
  return requestAuthJson<SellerDashboardDto>('/api/v1/seller/dashboard', token);
}

export function fetchSellerProducts(token: string): Promise<SellerProductDto[]> {
  return requestAuthJson<SellerProductDto[]>(API_ENDPOINTS.seller.products, token);
}

export interface CreateSellerProductInput {
  title: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualKind?: SellerProductVisualKind;
  visualTag: string;
  description?: string;
  variants?: string[];
  shippingNote?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  status?: 'active' | 'draft';
}

export interface UpdateSellerProductInput {
  title?: string;
  categorySlug?: string;
  priceUsd?: number;
  stock?: number;
  visualKind?: SellerProductVisualKind;
  visualTag?: string;
  description?: string;
  variants?: string[];
  shippingNote?: string;
  imageUrl?: string | null;
  galleryUrls?: string[];
  status?: 'active' | 'draft' | 'archived';
}

export function createSellerProduct(
  token: string,
  input: CreateSellerProductInput
): Promise<SellerProductDto> {
  return requestAuthJson<SellerProductDto>(API_ENDPOINTS.seller.products, token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateSellerProduct(
  token: string,
  id: string,
  input: UpdateSellerProductInput
): Promise<SellerProductDto> {
  return requestAuthJson<SellerProductDto>(
    `${API_ENDPOINTS.seller.products}/${encodeURIComponent(id)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    }
  );
}

export async function uploadSellerProductImage(
  token: string,
  file: File
): Promise<UploadedProductImageDto> {
  if (!ALLOWED_PRODUCT_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_PRODUCT_IMAGE_TYPES)[number])) {
    throw new CatalogApiError(
      'Unsupported image format. Please choose a JPEG, PNG, or WebP file.',
      415,
      'UNSUPPORTED_IMAGE_TYPE'
    );
  }
  if (file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new CatalogApiError(
      'Image must be larger than 0 bytes and at most 2 MB.',
      413,
      'IMAGE_TOO_LARGE'
    );
  }

  const response = await fetch(buildApiUrl(API_ENDPOINTS.seller.uploadProductImage), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type,
    },
    body: file,
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: UploadedProductImageDto;
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok || !payload?.data) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Upload failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'UPLOAD_FAILED'
    );
  }

  return payload.data;
}

export function fetchSellerOrders(token: string): Promise<SellerOrderDto[]> {
  return requestAuthJson<SellerOrderDto[]>('/api/v1/seller/orders', token);
}

export function updateSellerOrderLineStatus(
  token: string,
  orderId: string,
  productId: string,
  status: 'Confirmed' | 'Shipped' | 'Delivered'
): Promise<{ orderId: string; lineStatus: string }> {
  return requestAuthJson<{ orderId: string; lineStatus: string }>(
    `/api/v1/seller/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(productId)}/status`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export function fetchAdminOverview(token: string): Promise<AdminOverviewDto> {
  return requestAuthJson<AdminOverviewDto>('/api/v1/admin/overview', token);
}

export function fetchSellerApplications(
  token: string,
  status = 'all'
): Promise<AdminApplicationDto[]> {
  return requestAuthJson<AdminApplicationDto[]>(
    `/api/v1/admin/seller-applications?status=${encodeURIComponent(status)}`,
    token
  );
}

export function reviewSellerApplication(
  token: string,
  id: string,
  status: 'approved' | 'rejected',
  rejectionReason?: string
): Promise<SellerProfileDto> {
  return requestAuthJson<SellerProfileDto>(
    `/api/v1/admin/seller-applications/${encodeURIComponent(id)}/status`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(rejectionReason ? { rejectionReason } : {}) }),
    }
  );
}

export function fetchAdminProducts(token: string): Promise<SellerProductDto[]> {
  return requestAuthJson<SellerProductDto[]>('/api/v1/admin/products?limit=50', token);
}

export function moderateAdminProductStatus(
  token: string,
  id: string,
  status: 'active' | 'draft' | 'archived'
): Promise<SellerProductDto> {
  return requestAuthJson<SellerProductDto>(
    API_ENDPOINTS.admin.moderateProductStatus(id),
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export function fetchAuditLogs(token: string): Promise<AuditLogDto[]> {
  return requestAuthJson<AuditLogDto[]>('/api/v1/admin/audit-logs?limit=25', token);
}

export async function fetchAdminUsers(
  token: string,
  params: {
    page?: number;
    limit?: number;
    role?: string;
    status?: string;
    q?: string;
  } = {}
): Promise<AdminUsersPageDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.role && params.role !== 'all') search.set('role', params.role);
  if (params.status && params.status !== 'all') search.set('status', params.status);
  if (params.q && params.q.trim()) search.set('q', params.q.trim());
  const qs = search.toString();
  const path = qs ? `${API_ENDPOINTS.admin.users}?${qs}` : API_ENDPOINTS.admin.users;

  const res = await requestAuthEnvelope<AdminUserDto[]>(path, token);
  return {
    items: res.data ?? [],
    pagination: res.pagination ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      total: res.data?.length ?? 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export function updateAdminUserStatus(
  token: string,
  id: string,
  isActive: boolean
): Promise<AdminUserDto> {
  return requestAuthJson<AdminUserDto>(API_ENDPOINTS.admin.userStatus(id), token, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export async function fetchAdminOrders(
  token: string,
  params: {
    page?: number;
    limit?: number;
    status?: string;
  } = {}
): Promise<AdminOrdersPageDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.status && params.status !== 'all') search.set('status', params.status);
  const qs = search.toString();
  const path = qs ? `${API_ENDPOINTS.admin.orders}?${qs}` : API_ENDPOINTS.admin.orders;

  const res = await requestAuthEnvelope<AdminOrderDto[]>(path, token);
  return {
    items: res.data ?? [],
    pagination: res.pagination ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      total: res.data?.length ?? 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export function fetchAdminOrderById(token: string, id: string): Promise<AdminOrderDto> {
  return requestAuthJson<AdminOrderDto>(API_ENDPOINTS.admin.orderDetail(id), token);
}

export async function fetchAdminReviews(
  token: string,
  params: {
    page?: number;
    limit?: number;
    status?: string;
    rating?: string;
  } = {}
): Promise<AdminReviewsPageDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.status && params.status !== 'all') search.set('status', params.status);
  if (params.rating && params.rating !== 'all') search.set('rating', params.rating);
  const qs = search.toString();
  const path = qs ? `${API_ENDPOINTS.admin.reviews}?${qs}` : API_ENDPOINTS.admin.reviews;

  const res = await requestAuthEnvelope<AdminReviewDto[]>(path, token);
  return {
    items: res.data ?? [],
    pagination: res.pagination ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      total: res.data?.length ?? 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export function moderateAdminReviewStatus(
  token: string,
  id: string,
  status: 'published' | 'hidden',
  reason?: string
): Promise<AdminReviewDto> {
  return requestAuthJson<AdminReviewDto>(API_ENDPOINTS.admin.reviewStatus(id), token, {
    method: 'PATCH',
    body: JSON.stringify({
      status,
      ...(reason && reason.trim() ? { reason: reason.trim() } : {}),
    }),
  });
}

export interface AdminCategoryDto {
  _id: string;
  id: string;
  slug: string;
  name: string;
  subtitle?: string;
  parentId: string | null;
  parentName?: string | null;
  parentSlug?: string | null;
  childCount?: number;
  productCount?: number;
  itemCount: number;
  verified: boolean;
  icon: 'tech' | 'home' | 'audio' | 'desk';
  imageUrl?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminCategoryPayload {
  name: string;
  slug?: string;
  subtitle?: string | null;
  parentId?: string | null;
  icon?: 'tech' | 'home' | 'audio' | 'desk';
  imageUrl?: string | null;
  verified?: boolean;
  isActive?: boolean;
}

export async function fetchAdminCategories(token: string): Promise<AdminCategoryDto[]> {
  const res = await requestAuthEnvelope<AdminCategoryDto[]>(
    API_ENDPOINTS.admin.categories,
    token
  );
  return res.data ?? [];
}

export function createAdminCategory(
  token: string,
  payload: AdminCategoryPayload
): Promise<AdminCategoryDto> {
  return requestAuthJson<AdminCategoryDto>(API_ENDPOINTS.admin.categories, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminCategory(
  token: string,
  id: string,
  payload: Partial<AdminCategoryPayload>
): Promise<AdminCategoryDto> {
  return requestAuthJson<AdminCategoryDto>(API_ENDPOINTS.admin.categoryById(id), token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminCategory(
  token: string,
  id: string
): Promise<{ id: string; slug: string }> {
  return requestAuthJson<{ id: string; slug: string }>(
    API_ENDPOINTS.admin.categoryById(id),
    token,
    {
      method: 'DELETE',
    }
  );
}
