import { API_ENDPOINTS, buildApiUrl } from './apiContract';
import { CatalogApiError } from './catalogApi';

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

export interface SellerProductDto {
  _id: string;
  slug: string;
  title: string;
  sellerName: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualTag: string;
  status: 'active' | 'draft' | 'archived';
  description?: string;
}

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

export function createSellerProduct(
  token: string,
  input: {
    title: string;
    categorySlug: string;
    priceUsd: number;
    stock: number;
    visualTag: string;
    description?: string;
    status?: 'active' | 'draft';
  }
): Promise<SellerProductDto> {
  return requestAuthJson<SellerProductDto>(API_ENDPOINTS.seller.products, token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateSellerProduct(
  token: string,
  id: string,
  input: Partial<{ priceUsd: number; stock: number; status: 'active' | 'draft' | 'archived' }>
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
