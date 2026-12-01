import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
  SuccessBanner,
} from '../components/states/SystemStates';
import { CategoryGrid } from '../components/storefront/CategoryGrid';
import { FeaturedProductsGrid } from '../components/storefront/FeaturedProductsGrid';
import { GuaranteesStrip } from '../components/storefront/GuaranteesStrip';
import { HeroBanner } from '../components/storefront/HeroBanner';
import { NewArrivalsSection } from '../components/storefront/NewArrivalsSection';
import { SellerSpotlightSection } from '../components/storefront/SellerSpotlightSection';
import { Badge, RevealSection } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import {
  FEATURED_CATEGORIES,
  MARKETPLACE_GUARANTEES,
  SELLER_SPOTLIGHT,
  VERIFIED_SELLERS,
  formatMoney,
} from '../data/mockStorefront';
import { isLiveCatalogEnabled } from '../services/apiContract';
import { fetchCategories, fetchProducts } from '../services/catalogApi';
import type { CategoryItem, ProductItem, StorefrontViewState } from '../types/storefront';
import { buildCategoryTree, resolveCategoryFilterSlugs } from '../utils/categoryHierarchy';

const CATEGORY_DISPLAY_ORDER = [
  'electronics-tech',
  'home-living',
  'audio-studio',
  'workstation-gear',
];

export function HomePage() {
  const navigate = useNavigate();
  const { currency, cartCount, addToCart } = useMarketplace();
  const liveApi = isLiveCatalogEnabled();

  const [categories, setCategories] = useState<CategoryItem[]>(
    liveApi ? [] : FEATURED_CATEGORIES
  );
  const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>(
    liveApi ? [] : CATALOG_PRODUCTS
  );
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [viewState, setViewState] = useState<StorefrontViewState>(
    liveApi ? 'loading' : 'ready'
  );
  const [reloadNonce, setReloadNonce] = useState(0);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!liveApi) return;

    const controller = new AbortController();
    setViewState('loading');

    Promise.all([
      fetchCategories(controller.signal),
      fetchProducts({ limit: 24, sort: 'featured' }, controller.signal),
    ])
      .then(([cats, prodResult]) => {
        const sortedCats = [...cats].sort((a, b) => {
          const idxA = CATEGORY_DISPLAY_ORDER.indexOf(a.slug);
          const idxB = CATEGORY_DISPLAY_ORDER.indexOf(b.slug);
          return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
        });
        setCategories(sortedCats);
        setCatalogProducts(prodResult.items);
        setViewState('ready');
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setViewState('error');
      });

    return () => controller.abort();
  }, [liveApi, reloadNonce]);

  const isFiltered = activeCategory !== 'all' || searchQuery.trim().length > 0;

  const featuredProducts = useMemo(
    () => catalogProducts.filter((p) => p.featured),
    [catalogProducts]
  );

  const newArrivalProducts = useMemo(
    () => catalogProducts.filter((p) => !p.featured),
    [catalogProducts]
  );

  const rootCategories = useMemo(
    () => buildCategoryTree(categories).map((node) => node.category),
    [categories]
  );

  const filteredCatalog = useMemo(() => {
    if (!isFiltered) return featuredProducts;
    const q = searchQuery.trim().toLowerCase();
    const allowedSlugs =
      activeCategory !== 'all'
        ? resolveCategoryFilterSlugs(categories, activeCategory)
        : null;
    return catalogProducts.filter((product) => {
      const matchesCategory =
        !allowedSlugs || allowedSlugs.has(product.categorySlug.toLowerCase());
      const matchesSearch =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.sellerName.toLowerCase().includes(q) ||
        product.visualTag.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, catalogProducts, categories, featuredProducts, isFiltered, searchQuery]);

  function handleResetFilters() {
    setActiveCategory('all');
    setSearchQuery('');
    setViewState('ready');
  }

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
        `${product.title} (${formatMoney(product.priceUsd, currency)} ${currency}) has been added. Server-validated totals updated.`
      );
    }, 180);
  }

  const effectiveState: StorefrontViewState =
    viewState === 'ready' && filteredCatalog.length === 0 ? 'empty' : viewState;

  return (
    <StorefrontShell
      searchQuery={searchQuery}
      onSearchSubmit={(query) => {
        setSearchQuery(query);
        setViewState('ready');
      }}
      activeCategory={activeCategory}
      onSelectCategory={(slug) => {
        setActiveCategory(slug);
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

      <HeroBanner
        spotlight={SELLER_SPOTLIGHT}
        currency={currency}
        onExploreCatalog={() => navigate('/catalog')}
        onBrowseCategories={() => {
          document.getElementById('shop-by-category')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <RevealSection>
        <CategoryGrid
          categories={rootCategories}
          onSelectCategory={(slug) => navigate(`/catalog?category=${slug}`)}
          onViewAll={() => navigate('/catalog')}
        />
      </RevealSection>

      {isFiltered && effectiveState === 'ready' && (
        <div className="nc-active-filter-bar" role="status">
          <div className="nc-active-filter-meta">
            <Badge variant="brand">
              Showing {filteredCatalog.length} matching item
              {filteredCatalog.length === 1 ? '' : 's'}
            </Badge>
            {activeCategory !== 'all' && (
              <Badge variant="neutral">Category: {activeCategory}</Badge>
            )}
            {searchQuery && <Badge variant="neutral">Query: “{searchQuery}”</Badge>}
          </div>
          <button
            type="button"
            className="nc-section-link"
            onClick={handleResetFilters}
          >
            Clear filters
          </button>
        </div>
      )}

      {effectiveState === 'loading' && <LoadingSkeletonGrid />}
      {effectiveState === 'empty' && <EmptyState onReset={handleResetFilters} />}
      {effectiveState === 'error' && <ErrorBanner onRetry={handleRetry} />}
      {effectiveState === 'ready' && (
        <RevealSection>
          <FeaturedProductsGrid
            products={filteredCatalog}
            currency={currency}
            addingProductId={addingProductId}
            onAddToCart={handleAddToCart}
            onBrowseAll={handleResetFilters}
          />
        </RevealSection>
      )}

      {!isFiltered && effectiveState === 'ready' && (
        <RevealSection>
          <NewArrivalsSection
            products={newArrivalProducts}
            currency={currency}
            addingProductId={addingProductId}
            onAddToCart={handleAddToCart}
          />
        </RevealSection>
      )}

      <RevealSection>
        <SellerSpotlightSection
          sellers={VERIFIED_SELLERS}
          onFilterBySeller={(sellerName) =>
            navigate(`/catalog?seller=${encodeURIComponent(sellerName)}`)
          }
        />
      </RevealSection>

      <RevealSection>
        <GuaranteesStrip guarantees={MARKETPLACE_GUARANTEES} />
      </RevealSection>

      {(import.meta.env.DEV || import.meta.env.MODE === 'test') && (
        <aside
          id="scr-11-states"
          className="nc-qa-state-bar"
          aria-label="SCR-11 system state preview controls"
        >
          <span className="nc-qa-label">SCR-11 State Preview:</span>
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
    </StorefrontShell>
  );
}
