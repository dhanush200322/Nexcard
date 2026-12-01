import type {
  CartLineItem,
  CartReconciliationNotice,
  DemoOrder,
  DemoRole,
} from '../types/marketplace';
import type { CurrencyCode } from '../types/storefront';
import { API_ENDPOINTS, buildApiUrl } from './apiContract';
import { CatalogApiError, type PaginationMeta } from './catalogApi';

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
}

export interface AuthResponseDto {
  user: AuthUserDto;
  token: string;
}

export interface ServerCartDto {
  items: CartLineItem[];
  itemCount: number;
  subtotalUsd: number;
  notices?: CartReconciliationNotice[];
}

export interface ServerOrdersPageDto {
  items: DemoOrder[];
  pagination: PaginationMeta;
}

async function requestEnvelopeJson<T>(
  endpointPath: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<{ data: T; pagination?: PaginationMeta }> {
  const { token, headers, ...rest } = options;
  const response = await fetch(buildApiUrl(endpointPath), {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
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

async function requestJson<T>(
  endpointPath: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const response = await fetch(buildApiUrl(endpointPath), {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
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

export function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponseDto> {
  return requestJson<AuthResponseDto>(API_ENDPOINTS.auth.register, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponseDto> {
  return requestJson<AuthResponseDto>(API_ENDPOINTS.auth.login, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function logoutUser(token: string | null): Promise<{ success: boolean }> {
  return requestJson<{ success: boolean }>(API_ENDPOINTS.auth.logout, {
    method: 'POST',
    token,
  });
}

export function deleteMyAccount(
  token: string,
  input: { password: string; confirmPhrase: 'DELETE' }
): Promise<{
  success: boolean;
  data: { deleted: boolean; anonymized: boolean; ordersPreservedCount: number };
  message: string;
}> {
  return requestJson(API_ENDPOINTS.auth.me, {
    method: 'DELETE',
    token,
    body: JSON.stringify(input),
  });
}

export function requestPasswordReset(
  email: string
): Promise<{ success: boolean; message: string }> {
  return requestJson<{ success: boolean; message: string }>(
    API_ENDPOINTS.auth.forgotPassword,
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    }
  );
}

export function confirmPasswordReset(input: {
  token: string;
  password: string;
}): Promise<{ success: boolean; message: string }> {
  return requestJson<{ success: boolean; message: string }>(
    API_ENDPOINTS.auth.resetPassword,
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
}

export function fetchCurrentUser(token: string): Promise<{ user: AuthUserDto }> {
  return requestJson<{ user: AuthUserDto }>('/api/v1/auth/me', {
    method: 'GET',
    token,
  });
}

export function fetchServerCart(token: string): Promise<ServerCartDto> {
  return requestJson<ServerCartDto>(API_ENDPOINTS.cart.base, {
    method: 'GET',
    token,
  });
}

export function addServerCartItem(
  token: string,
  input: { productId: string; quantity: number; variant?: string }
): Promise<ServerCartDto> {
  return requestJson<ServerCartDto>(`${API_ENDPOINTS.cart.base}/items`, {
    method: 'POST',
    token,
    body: JSON.stringify(input),
  });
}

export function updateServerCartItem(
  token: string,
  productId: string,
  input: { quantity: number; variant?: string }
): Promise<ServerCartDto> {
  return requestJson<ServerCartDto>(
    `${API_ENDPOINTS.cart.base}/items/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      token,
      body: JSON.stringify(input),
    }
  );
}

export function removeServerCartItem(
  token: string,
  productId: string,
  variant?: string
): Promise<ServerCartDto> {
  const qs = variant ? `?variant=${encodeURIComponent(variant)}` : '';
  return requestJson<ServerCartDto>(
    `${API_ENDPOINTS.cart.base}/items/${encodeURIComponent(productId)}${qs}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function clearServerCart(token: string): Promise<ServerCartDto> {
  return requestJson<ServerCartDto>(API_ENDPOINTS.cart.base, {
    method: 'DELETE',
    token,
  });
}

export function mergeServerCart(
  token: string,
  items: Array<{ productId: string; quantity: number; variant?: string }>,
  idempotencyKey?: string
): Promise<ServerCartDto> {
  return requestJson<ServerCartDto>(API_ENDPOINTS.cart.merge, {
    method: 'POST',
    token,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    body: JSON.stringify({
      items,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    }),
  });
}

export function createServerDemoOrder(
  token: string,
  input: {
    currency: CurrencyCode;
    idempotencyKey?: string;
    directItem?: {
      productId: string;
      quantity: number;
      variant?: string;
    };
    shippingAddress: {
      fullName: string;
      email: string;
      street: string;
      city: string;
      postalCode: string;
      country: string;
    };
  }
): Promise<DemoOrder> {
  return requestJson<DemoOrder>(API_ENDPOINTS.orders.demoCheckout, {
    method: 'POST',
    token,
    headers: input.idempotencyKey
      ? { 'Idempotency-Key': input.idempotencyKey }
      : undefined,
    body: JSON.stringify(input),
  });
}

export function fetchServerOrders(token: string): Promise<DemoOrder[]> {
  return requestJson<DemoOrder[]>(API_ENDPOINTS.orders.list, {
    method: 'GET',
    token,
  });
}

export async function fetchServerOrdersPage(
  token: string,
  params: { page?: number; limit?: number } = {}
): Promise<ServerOrdersPageDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const path = qs ? `${API_ENDPOINTS.orders.list}?${qs}` : API_ENDPOINTS.orders.list;

  const res = await requestEnvelopeJson<DemoOrder[]>(path, {
    method: 'GET',
    token,
  });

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

export function fetchServerOrderById(token: string, orderId: string): Promise<DemoOrder> {
  return requestJson<DemoOrder>(API_ENDPOINTS.orders.detail(orderId), {
    method: 'GET',
    token,
  });
}
