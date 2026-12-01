import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
  SuccessBanner,
} from '../components/states/SystemStates';
import {
  FilterSidebar,
  type CatalogFilterValues,
} from '../components/storefront/FilterSidebar';
import { ProductCard } from '../components/storefront/ProductCard';
import { Button, Card, Drawer, Pagination, Select } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import { NAV_CATEGORIES, formatMoney } from '../data/mockStorefront';
import { isLiveCatalogEnabled } from '../services/apiContract';
import { fetchCategories, fetchProducts, type PaginationMeta } from '../services/catalogApi';
import type { CategoryItem, ProductItem, StorefrontViewState } from '../types/storefront';
import { resolveCategoryFilterSlugs } from '../utils/categoryHierarchy';
import './CatalogPage.css';

type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest';

const PAGE_SIZE = 6;

export function CatalogPage() {
  const navigate = useNavigate();
  const { currency, cartCount, addToCart } = useMarketplace();
  const [searchParams, setSearchParams] = useSearchParams();
  const liveApi = isLiveCatalogEnabled();

  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [viewState, setViewState] = useState<StorefrontViewState>(
    liveApi ? 'loading' : 'ready'
  );
  const [apiProducts, setApiProducts] = useState<ProductItem[]>([]);
  const [apiPagination, setApiPagination] = useState<PaginationMeta>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [apiSellers, setApiSellers] = useState<string[]>([]);
  const [apiCategories, setApiCategories] = useState<CategoryItem[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const searchQuery = searchParams.get('q') ?? '';
  const activeCategory = searchParams.get('category') ?? 'all';
  const activeSeller = searchParams.get('seller') ?? 'all';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const stockFilter = (searchParams.get('stock') ?? 'all') as CatalogFilterValues['stock'];
  const sortBy = (searchParams.get('sort') ?? 'featured') as SortOption;
  const rawPage = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const currentPage = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  useEffect(() => {
    if (!liveApi) return;
    const controller = new AbortController();
    Promise.all([
      fetchProducts({ limit: 50 }, controller.signal),
      fetchCategories(controller.signal),
    ])
      .then(([res, cats]) => {
        const sellers = Array.from(new Set(res.items.map((p) => p.sellerName))).sort();
        setApiSellers(sellers);
        setApiCategories(cats);
      })
      .catch(() => {
        // Seller dropdown and category tree fall back gracefully if initial prefetch fails
      });
    return () => controller.abort();
  }, [liveApi]);

  useEffect(() => {
    if (!liveApi) return;
    const controller = new AbortController();
    setViewState('loading');

    fetchProducts(
      {
        q: searchQuery,
        category: activeCategory,
        seller: activeSeller,
        minPrice,
        maxPrice,
        stock: stockFilter,
        sort: sortBy,
        page: currentPage,
        limit: PAGE_SIZE,
      },
      controller.signal
    )
      .then((res) => {
        setApiProducts(res.items);
        setApiPagination(res.pagination);
        setViewState('ready');
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setViewState('error');
      });

    return () => controller.abort();
  }, [
    liveApi,
    searchQuery,
    activeCategory,
    activeSeller,
    minPrice,
    maxPrice,
    stockFilter,
    sortBy,
    currentPage,
    reloadNonce,
  ]);

  const uniqueSellers = useMemo(() => {
    if (liveApi) {
      if (apiSellers.length > 0) return apiSellers;
      return Array.from(new Set(apiProducts.map((p) => p.sellerName))).sort();
    }
    return Array.from(new Set(CATALOG_PRODUCTS.map((p) => p.sellerName))).sort();
  }, [apiProducts, apiSellers, liveApi]);

  function updateParams(updates: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    for (const [key, val] of Object.entries(updates)) {
      if (!val || val === 'all' || (key === 'sort' && val === 'featured')) {
        next.delete(key);
      } else {
        next.set(key, val);
      }
    }
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  }

  function handleClearAll() {
    setSearchParams({});
    setViewState('ready');
  }

  const mockFilteredAndSorted = useMemo(() => {
    if (liveApi) return [];
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice !== '' ? Number(minPrice) : null;
    const max = maxPrice !== '' ? Number(maxPrice) : null;

    const allowedCategorySlugs =
      activeCategory !== 'all'
        ? resolveCategoryFilterSlugs([], activeCategory)
        : null;

    const filtered = CATALOG_PRODUCTS.filter((product) => {
      if (
        allowedCategorySlugs &&
        !allowedCategorySlugs.has(product.categorySlug.toLowerCase())
      ) {
        return false;
      }
      if (activeSeller !== 'all' && product.sellerName !== activeSeller) {
        return false;
      }
      if (
        q &&
        !product.title.toLowerCase().includes(q) &&
        !product.sellerName.toLowerCase().includes(q) &&
        !product.visualTag.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && product.priceUsd < min) {
        return false;
      }
      if (max !== null && !Number.isNaN(max) && product.priceUsd > max) {
        return false;
      }
      if (stockFilter === 'in_stock' && product.stock <= 0) {
        return false;
      }
      if (stockFilter === 'low_stock' && (product.stock <= 0 || product.stock > 5)) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return a.priceUsd - b.priceUsd;
        case 'price_desc':
          return b.priceUsd - a.priceUsd;
        case 'rating_desc':
          return (b.rating ?? 0) - (a.rating ?? 0);
        case 'newest':
          return (b.releaseOrder ?? 0) - (a.releaseOrder ?? 0);
        case 'featured':
        default:
          return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      }
    });
  }, [activeCategory, activeSeller, liveApi, maxPrice, minPrice, searchQuery, sortBy, stockFilter]);

  const totalItems = liveApi ? apiPagination.total : mockFilteredAndSorted.length;
  const totalPages = liveApi
    ? Math.max(1, apiPagination.totalPages)
    : Math.max(1, Math.ceil(mockFilteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = liveApi
    ? apiProducts
    : mockFilteredAndSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters =
    activeCategory !== 'all' ||
    activeSeller !== 'all' ||
    searchQuery.trim() !== '' ||
    minPrice !== '' ||
    maxPrice !== '' ||
    stockFilter !== 'all';

  const activeCategoryLabel = useMemo(() => {
    if (activeCategory === 'all') return 'All Marketplace Goods';
    const matched = apiCategories.find((c) => c.slug === activeCategory);
    if (matched) {
      const parent = matched.parentId
        ? apiCategories.find((c) => c.id === matched.parentId)
        : null;
      return parent ? `${parent.name} / ${matched.name}` : matched.name;
    }
    return (
      NAV_CATEGORIES.find((c) => c.slug === activeCategory)?.label ??
      'All Marketplace Goods'
    );
  }, [activeCategory, apiCategories]);

  const effectiveState: StorefrontViewState =
    viewState === 'ready' && totalItems === 0 ? 'empty' : viewState;

  function handleRetry() {
    if (liveApi) {
      setReloadNonce((n) => n + 1);
    } else {
      setViewState('ready');
    }
  }

  function handleAddToCart(product: ProductItem) {
    setAddingProductId(product.id);
    window.setTimeout(() => {
      addToCart(product, 1);
      setAddingProductId(null);
      setSuccessNotice(
        `${product.title} (${formatMoney(product.priceUsd, currency)} ${currency}) added to Demo Cart.`
      );
    }, 180);
  }

  const filterSidebarNode = (
    <FilterSidebar
      filters={{
        category: activeCategory,
        seller: activeSeller,
        minPrice,
        maxPrice,
        stock: stockFilter,
      }}
      categories={apiCategories}
      sellers={uniqueSellers}
      hasActiveFilters={hasActiveFilters}
      onClearAll={handleClearAll}
      onChange={(patch) => {
        updateParams({
          category: patch.category !== undefined ? patch.category : activeCategory,
          seller: patch.seller !== undefined ? patch.seller : activeSeller,
          minPrice: patch.minPrice !== undefined ? patch.minPrice : minPrice,
          maxPrice: patch.maxPrice !== undefined ? patch.maxPrice : maxPrice,
          stock: patch.stock !== undefined ? patch.stock : stockFilter,
        });
      }}
    />
  );

  return (
    <StorefrontShell
      searchQuery={searchQuery}
      onSearchSubmit={(query) => {
        updateParams({ q: query || null });
        setViewState('ready');
      }}
      activeCategory={activeCategory}
      onSelectCategory={(slug) => {
        updateParams({ category: slug });
        setViewState('ready');
      }}
      headerDisabled={viewState === 'error'}
    >
      {successNotice && (
        <SuccessBanner
          title="Added to Demo Cart"
          message={successNotice}
          demoCartCount={cartCount}
          onDismiss={() => setSuccessNotice(null)}
          onViewCart={() => navigate('/cart')}
        />
      )}

      <nav className="nc-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Catalog</span>
        {activeCategory !== 'all' && (
          <>
            <span aria-hidden="true">/</span>
            <span>{activeCategoryLabel}</span>
          </>
        )}
      </nav>

      <header className="nc-catalog-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">
            {activeCategory === 'all' ? 'Marketplace Catalog' : activeCategoryLabel}
          </h1>
          <p className="nc-catalog-count" role="status">
            {totalItems === 0
              ? '0 products found'
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                  safePage * PAGE_SIZE,
                  totalItems
                )} of ${totalItems} curated products`}
          </p>
        </div>

        <div className="nc-catalog-controls">
          <Button
            variant="secondary"
            size="sm"
            className="nc-mobile-filter-btn"
            onClick={() => setMobileFiltersOpen(true)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Filters</span>
          </Button>

          <Select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => updateParams({ sort: e.target.value })}
            options={[
              { value: 'featured', label: 'Sort: Featured' },
              { value: 'price_asc', label: 'Price: Low to High' },
              { value: 'price_desc', label: 'Price: High to Low' },
              { value: 'rating_desc', label: 'Highest Rated' },
              { value: 'newest', label: 'Newest Arrivals' },
            ]}
          />
        </div>
      </header>

      {hasActiveFilters && (
        <div className="nc-active-filter-bar" role="region" aria-label="Active filters">
          <div className="nc-active-filter-meta">
            {activeCategory !== 'all' && (
              <button
                type="button"
                className="nc-filter-chip"
                aria-label={`Remove category filter ${activeCategoryLabel}`}
                onClick={() => updateParams({ category: 'all' })}
              >
                <span>Category: {activeCategoryLabel}</span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {activeSeller !== 'all' && (
              <button
                type="button"
                className="nc-filter-chip"
                aria-label={`Remove seller filter ${activeSeller}`}
                onClick={() => updateParams({ seller: 'all' })}
              >
                <span>Seller: {activeSeller}</span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {searchQuery && (
              <button
                type="button"
                className="nc-filter-chip"
                aria-label={`Remove search filter ${searchQuery}`}
                onClick={() => updateParams({ q: null })}
              >
                <span>Search: “{searchQuery}”</span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {(minPrice || maxPrice) && (
              <button
                type="button"
                className="nc-filter-chip"
                aria-label="Remove price range filter"
                onClick={() => updateParams({ minPrice: null, maxPrice: null })}
              >
                <span>
                  Price: ${minPrice || '0'} – ${maxPrice || '∞'}
                </span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {stockFilter !== 'all' && (
              <button
                type="button"
                className="nc-filter-chip"
                aria-label="Remove availability filter"
                onClick={() => updateParams({ stock: 'all' })}
              >
                <span>
                  Stock: {stockFilter === 'in_stock' ? 'In Stock' : 'Low Stock'}
                </span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
          <button type="button" className="nc-section-link" onClick={handleClearAll}>
            Clear all filters
          </button>
        </div>
      )}

      <div className="nc-catalog-layout">
        <aside className="nc-catalog-sidebar" aria-label="Catalog filters">
          <Card padding="md">{filterSidebarNode}</Card>
        </aside>

        <div className="nc-catalog-main">
          {effectiveState === 'loading' && <LoadingSkeletonGrid />}
          {effectiveState === 'empty' && (
            <EmptyState
              title="No products match your current filters"
              description="Adjust your price range, availability, or search term to explore the full curated catalog."
              onReset={handleClearAll}
            />
          )}
          {effectiveState === 'error' && <ErrorBanner onRetry={handleRetry} />}
          {effectiveState === 'ready' && (
            <>
              <div className="nc-catalog-grid">
                {paginatedProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currency={currency}
                    isAdding={addingProductId === product.id}
                    onAddToCart={handleAddToCart}
                  />
                ))}
              </div>

              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                onPageChange={(page) => {
                  updateParams({ page: String(page) }, false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </div>
      </div>

      {(import.meta.env.DEV || import.meta.env.MODE === 'test') && (
        <aside className="nc-qa-state-bar" aria-label="SCR-02 state preview controls">
          <span className="nc-qa-label">SCR-02 / SCR-11 State Preview:</span>
          {(['ready', 'loading', 'empty', 'error'] as StorefrontViewState[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`nc-btn nc-btn-sm ${
                effectiveState === mode ? 'nc-btn-primary' : 'nc-btn-secondary'
              }`}
              onClick={() => setViewState(mode)}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </aside>
      )}

      <Drawer
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Catalog Filters"
        side="left"
        footer={
          <Button variant="primary" fullWidth onClick={() => setMobileFiltersOpen(false)}>
            Show {totalItems} Results
          </Button>
        }
      >
        {filterSidebarNode}
      </Drawer>
    </StorefrontShell>
  );
}
