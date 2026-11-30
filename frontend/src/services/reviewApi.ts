import { API_ENDPOINTS, buildApiUrl } from './apiContract';
import { CatalogApiError, type PaginationMeta } from './catalogApi';

export interface ProductReviewDto {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewEligibilityDto {
  eligible: boolean;
  reason: 'ELIGIBLE' | 'ALREADY_REVIEWED' | 'NOT_DELIVERED' | 'NO_PURCHASE';
  existingReview: ProductReviewDto | null;
}

export interface ReviewListResponseDto {
  items: ProductReviewDto[];
  averageRating: number;
  reviewCount: number;
  pagination: PaginationMeta;
}

async function requestReviewJson<T>(
  endpointPath: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const response = await fetch(buildApiUrl(endpointPath), {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: unknown;
        meta?: Record<string, unknown>;
        pagination?: PaginationMeta;
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok) {
    throw new CatalogApiError(
      payload?.error?.message ?? `Review request failed with status ${response.status}`,
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR'
    );
  }

  return payload as T;
}

export async function fetchProductReviews(
  productIdOrSlug: string,
  params: { page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<ReviewListResponseDto> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  const base = API_ENDPOINTS.reviews.list(productIdOrSlug);
  const path = qs ? `${base}?${qs}` : base;

  const res = await requestReviewJson<{
    data?: ProductReviewDto[];
    meta?: { averageRating?: number; reviewCount?: number };
    pagination?: PaginationMeta;
  }>(path, { signal });

  return {
    items: res.data ?? [],
    averageRating: Number(res.meta?.averageRating ?? 0),
    reviewCount: Number(res.meta?.reviewCount ?? 0),
    pagination: res.pagination ?? {
      page: 1,
      limit: 5,
      total: res.data?.length ?? 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function fetchReviewEligibility(
  token: string,
  productIdOrSlug: string,
  signal?: AbortSignal
): Promise<ReviewEligibilityDto> {
  const res = await requestReviewJson<{ data: ReviewEligibilityDto }>(
    API_ENDPOINTS.reviews.eligibility(productIdOrSlug),
    { signal },
    token
  );
  return res.data;
}

export async function submitProductReview(
  token: string,
  productIdOrSlug: string,
  input: { rating: number; title: string; comment: string }
): Promise<{ review: ProductReviewDto; averageRating: number; reviewCount: number }> {
  const res = await requestReviewJson<{
    data: ProductReviewDto;
    meta?: { averageRating?: number; reviewCount?: number };
  }>(
    API_ENDPOINTS.reviews.list(productIdOrSlug),
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
  return {
    review: res.data,
    averageRating: Number(res.meta?.averageRating ?? res.data.rating),
    reviewCount: Number(res.meta?.reviewCount ?? 1),
  };
}

export async function updateProductReview(
  token: string,
  reviewId: string,
  input: { rating?: number; title?: string; comment?: string }
): Promise<{ review: ProductReviewDto; averageRating: number; reviewCount: number }> {
  const res = await requestReviewJson<{
    data: ProductReviewDto;
    meta?: { averageRating?: number; reviewCount?: number };
  }>(
    API_ENDPOINTS.reviews.item(reviewId),
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    token
  );
  return {
    review: res.data,
    averageRating: Number(res.meta?.averageRating ?? res.data.rating),
    reviewCount: Number(res.meta?.reviewCount ?? 1),
  };
}

export async function deleteProductReview(
  token: string,
  reviewId: string
): Promise<{ averageRating: number; reviewCount: number }> {
  const res = await requestReviewJson<{
    meta?: { averageRating?: number; reviewCount?: number };
  }>(
    API_ENDPOINTS.reviews.item(reviewId),
    { method: 'DELETE' },
    token
  );
  return {
    averageRating: Number(res.meta?.averageRating ?? 0),
    reviewCount: Number(res.meta?.reviewCount ?? 0),
  };
}
