import type { CategoryItem, ProductItem } from '../types/storefront';
import { API_ENDPOINTS, buildApiUrl, resolveMediaUrl } from './apiContract';

export interface ProductQueryParams {
  q?: string;
  category?: string;
  seller?: string;
  minPrice?: string;
  maxPrice?: string;
  stock?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  featured?: boolean;
  sort?: 'featured' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest';
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export class CatalogApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status = 500, code = 'API_ERROR') {
    super(message);
    this.name = 'CatalogApiError';
    this.status = status;
    this.code = code;
  }
}

type RawRecord = Record<string, unknown>;

function mapCategory(raw: RawRecord): CategoryItem {
  return {
    id: String(raw.id ?? raw._id ?? raw.slug ?? ''),
    slug: String(raw.slug ?? ''),
    name: String(raw.name ?? ''),
    parentId: typeof raw.parentId === 'string' && raw.parentId.trim() ? raw.parentId : null,
    itemCount: Number(raw.itemCount ?? 0),
    verified: Boolean(raw.verified),
    icon: (raw.icon as CategoryItem['icon']) ?? 'tech',
    imageUrl: typeof raw.imageUrl === 'string' ? resolveMediaUrl(raw.imageUrl) : undefined,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : undefined,
  };
}

function mapProduct(raw: RawRecord): ProductItem {
  return {
    id: String(raw.id ?? raw._id ?? raw.slug ?? ''),
    slug: String(raw.slug ?? ''),
    sku: typeof raw.sku === 'string' ? raw.sku : undefined,
    title: String(raw.title ?? ''),
    sellerName: String(raw.sellerName ?? ''),
    categorySlug: String(raw.categorySlug ?? ''),
    priceUsd: Number(raw.priceUsd ?? 0),
    stock: Number(raw.stock ?? 0),
    visualKind: (raw.visualKind as ProductItem['visualKind']) ?? 'headphones',
    visualTag: String(raw.visualTag ?? ''),
    imageUrl: typeof raw.imageUrl === 'string' ? resolveMediaUrl(raw.imageUrl) : undefined,
    galleryUrls: Array.isArray(raw.galleryUrls)
      ? (raw.galleryUrls as string[]).map((u) => resolveMediaUrl(u) ?? u)
      : undefined,
    description: typeof raw.description === 'string' ? raw.description : undefined,
    rating: typeof raw.rating === 'number' ? raw.rating : undefined,
    reviewCount: typeof raw.reviewCount === 'number' ? raw.reviewCount : undefined,
    variants: Array.isArray(raw.variants) ? (raw.variants as string[]) : undefined,
    featured: typeof raw.featured === 'boolean' ? raw.featured : undefined,
    releaseOrder: typeof raw.releaseOrder === 'number' ? raw.releaseOrder : undefined,
    specs: Array.isArray(raw.specs)
      ? (raw.specs as ProductItem['specs'])
      : undefined,
    shippingNote: typeof raw.shippingNote === 'string' ? raw.shippingNote : undefined,
    reviews: Array.isArray(raw.reviews)
      ? (raw.reviews as ProductItem['reviews'])
      : undefined,
  };
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    | { success?: boolean; data?: unknown; error?: { code?: string; message?: string } }
    | null;

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return payload as T;
}

export async function fetchCategories(signal?: AbortSignal): Promise<CategoryItem[]> {
  const url = buildApiUrl(API_ENDPOINTS.catalog.categories);
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  const payload = await parseJsonResponse<{ data?: RawRecord[] }>(response);
  return Array.isArray(payload.data) ? payload.data.map(mapCategory) : [];
}

export async function fetchProducts(
  params: ProductQueryParams = {},
  signal?: AbortSignal
): Promise<{ items: ProductItem[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.q?.trim()) query.set('q', params.q.trim());
  if (params.category && params.category !== 'all') query.set('category', params.category);
  if (params.seller && params.seller !== 'all') query.set('seller', params.seller);
  if (params.minPrice !== undefined && params.minPrice !== '') {
    query.set('minPrice', params.minPrice);
  }
  if (params.maxPrice !== undefined && params.maxPrice !== '') {
    query.set('maxPrice', params.maxPrice);
  }
  if (params.stock && params.stock !== 'all') query.set('stock', params.stock);
  if (params.featured !== undefined) query.set('featured', String(params.featured));
  if (params.sort) query.set('sort', params.sort);
  if (params.page !== undefined) query.set('page', String(params.page));
  if (params.limit !== undefined) query.set('limit', String(params.limit));

  const qs = query.toString();
  const url = `${buildApiUrl(API_ENDPOINTS.catalog.products)}${qs ? `?${qs}` : ''}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  const payload = await parseJsonResponse<{
    data?: RawRecord[];
    pagination?: PaginationMeta;
  }>(response);

  const items = Array.isArray(payload.data) ? payload.data.map(mapProduct) : [];
  const pagination: PaginationMeta = payload.pagination ?? {
    page: params.page ?? 1,
    limit: params.limit ?? 6,
    total: items.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  return { items, pagination };
}

export async function fetchProductBySlug(
  slug: string,
  signal?: AbortSignal
): Promise<ProductItem | null> {
  const url = buildApiUrl(API_ENDPOINTS.catalog.productBySlug(slug));
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (response.status === 404) {
    return null;
  }

  const payload = await parseJsonResponse<{ data?: RawRecord }>(response);
  return payload.data ? mapProduct(payload.data) : null;
}
