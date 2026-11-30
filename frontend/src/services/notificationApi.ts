import type { AppNotification } from '../types/marketplace';
import { buildApiUrl, getApiBaseUrl } from './apiContract';
import { CatalogApiError } from './catalogApi';

export interface NotificationFeedResponse {
  items: AppNotification[];
  unreadCount: number;
}

export function getSocketOrigin(): string {
  const base = getApiBaseUrl();
  try {
    return new URL(base).origin;
  } catch {
    return 'http://localhost:5000';
  }
}

async function requestNotificationJson<T>(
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

  const payload = (await response.json().catch(() => null)) as T & {
    error?: { code?: string; message?: string };
  };

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return payload;
}

export async function fetchNotifications(
  token: string,
  params: { unread?: boolean; page?: number; limit?: number } = {}
): Promise<NotificationFeedResponse> {
  const qs = new URLSearchParams();
  if (params.unread !== undefined) qs.set('unread', String(params.unread));
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const res = await requestNotificationJson<{
    data: AppNotification[];
    meta?: { unreadCount?: number };
  }>(`/api/v1/notifications${query ? `?${query}` : ''}`, token);

  return {
    items: Array.isArray(res.data) ? res.data : [],
    unreadCount: res.meta?.unreadCount ?? 0,
  };
}

export async function markNotificationReadApi(
  token: string,
  id: string
): Promise<{ item: AppNotification; unreadCount: number }> {
  const res = await requestNotificationJson<{
    data: AppNotification;
    meta?: { unreadCount?: number };
  }>(`/api/v1/notifications/${encodeURIComponent(id)}/read`, token, {
    method: 'PATCH',
  });

  return {
    item: res.data,
    unreadCount: res.meta?.unreadCount ?? 0,
  };
}

export async function markAllNotificationsReadApi(
  token: string
): Promise<{ unreadCount: number }> {
  const res = await requestNotificationJson<{
    meta?: { unreadCount?: number };
  }>('/api/v1/notifications/read-all', token, {
    method: 'PATCH',
  });

  return {
    unreadCount: res.meta?.unreadCount ?? 0,
  };
}
