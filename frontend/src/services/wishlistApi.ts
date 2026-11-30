import type { ProductVisualKind } from '../types/storefront';
import { API_ENDPOINTS, buildApiUrl, resolveMediaUrl } from './apiContract';
import { CatalogApiError } from './catalogApi';

export interface WishlistItemDto {
  id: string;
  productId: string;
  slug: string;
  title: string;
  sellerName: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualKind: ProductVisualKind;
  visualTag: string;
  imageUrl?: string;
  variants: string[];
  status: 'active' | 'draft' | 'archived';
  available: boolean;
  savedAt: string;
}

export interface WishlistFeedDto {
  items: WishlistItemDto[];
  savedProductIds: string[];
  total: number;
}

async function requestWishlistJson<T>(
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
        data?: unknown;
        meta?: { total?: number; savedProductIds?: string[] };
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Wishlist request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return payload as T;
}

export async function fetchWishlist(
  token: string,
  params: { page?: number; limit?: number } = {}
): Promise<WishlistFeedDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const path = qs ? `${API_ENDPOINTS.wishlist.base}?${qs}` : API_ENDPOINTS.wishlist.base;

  const res = await requestWishlistJson<{
    data?: WishlistItemDto[];
    meta?: { total?: number; savedProductIds?: string[] };
  }>(path, token);

  const items = (res.data ?? []).map((item) => ({
    ...item,
    imageUrl: resolveMediaUrl(item.imageUrl),
  }));

  return {
    items,
    savedProductIds: res.meta?.savedProductIds ?? items.map((i) => i.productId),
    total: res.meta?.total ?? items.length,
  };
}

export async function addWishlistItem(
  token: string,
  productId: string
): Promise<{ savedProductIds: string[]; alreadySaved: boolean }> {
  const res = await requestWishlistJson<{
    data?: { alreadySaved?: boolean };
    meta?: { savedProductIds?: string[] };
  }>(API_ENDPOINTS.wishlist.base, token, {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });

  return {
    savedProductIds: res.meta?.savedProductIds ?? [],
    alreadySaved: Boolean(res.data?.alreadySaved),
  };
}

export async function removeWishlistItem(
  token: string,
  productId: string
): Promise<{ savedProductIds: string[] }> {
  const res = await requestWishlistJson<{
    meta?: { savedProductIds?: string[] };
  }>(API_ENDPOINTS.wishlist.item(productId), token, {
    method: 'DELETE',
  });

  return {
    savedProductIds: res.meta?.savedProductIds ?? [],
  };
}
