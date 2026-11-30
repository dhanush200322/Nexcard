import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApiUrl } from './apiContract';
import {
  CatalogApiError,
  fetchCategories,
  fetchProductBySlug,
  fetchProducts,
} from './catalogApi';

describe('catalogApi service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes endpoint paths against VITE_API_BASE_URL cleanly', () => {
    expect(buildApiUrl('/api/v1/products')).toBe('http://localhost:5000/api/v1/products');
    expect(buildApiUrl('/api/v1/categories')).toBe('http://localhost:5000/api/v1/categories');
  });

  it('fetches and maps categories from backend payload', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              _id: 'cat-1',
              slug: 'audio-studio',
              name: 'Audio & Studio',
              itemCount: 64,
              verified: true,
              icon: 'audio',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const categories = await fetchCategories();
    expect(categories).toHaveLength(1);
    expect(categories[0]).toMatchObject({
      id: 'cat-1',
      slug: 'audio-studio',
      name: 'Audio & Studio',
      verified: true,
    });
  });

  it('fetches paginated products with filters and maps _id to id', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              _id: 'prod-123',
              slug: 'studio-wireless-headphones',
              title: 'Studio Wireless Headphones',
              sellerName: 'Klang Audio',
              categorySlug: 'audio-studio',
              priceUsd: 249,
              stock: 18,
              visualKind: 'headphones',
              visualTag: 'AUDIO',
            },
          ],
          pagination: {
            page: 1,
            limit: 6,
            total: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await fetchProducts({
      category: 'audio-studio',
      q: 'headphones',
      sort: 'price_asc',
      page: 1,
      limit: 6,
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      'http://localhost:5000/api/v1/products?q=headphones&category=audio-studio&sort=price_asc&page=1&limit=6',
      expect.any(Object)
    );
    expect(result.items[0].id).toBe('prod-123');
    expect(result.pagination.total).toBe(1);
  });

  it('returns null when product detail endpoint returns 404', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const product = await fetchProductBySlug('unknown-slug');
    expect(product).toBeNull();
  });

  it('throws CatalogApiError on 500 server failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          error: { code: 'DATABASE_UNAVAILABLE', message: 'Database connection is unavailable' },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(fetchProducts()).rejects.toBeInstanceOf(CatalogApiError);
  });
});
