import {
  CheckCircle2,
  Heart,
  LockKeyhole,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
  SuccessBanner,
} from '../components/states/SystemStates';
import { ProductCard } from '../components/storefront/ProductCard';
import { StockBadge } from '../components/storefront/StockBadge';
import { Badge, Button, Card, FallbackImage, RatingSummary, RevealSection } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { CATALOG_PRODUCTS } from '../data/mockCatalog';
import {
  NAV_CATEGORIES,
  VERIFIED_SELLERS,
  formatMoney,
} from '../data/mockStorefront';
import { isLiveCatalogEnabled } from '../services/apiContract';
import { fetchProductBySlug, fetchProducts } from '../services/catalogApi';
import type { ProductItem } from '../types/storefront';
import './ProductDetailPage.css';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    currency,
    cartCount,
    addToCart,
    isProductSaved,
    isWishlistPending,
    toggleWishlist,
  } = useMarketplace();
  const liveApi = isLiveCatalogEnabled();

  const mockProduct = useMemo(
    () => (liveApi ? undefined : CATALOG_PRODUCTS.find((item) => item.slug === slug)),
    [liveApi, slug]
  );

  const [apiProduct, setApiProduct] = useState<ProductItem | null>(null);
  const [apiCatalog, setApiCatalog] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState<boolean>(liveApi);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!liveApi || !slug) {
      setLoading(false);
      setLoadError(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);

    Promise.all([
      fetchProductBySlug(slug, controller.signal),
      fetchProducts({ limit: 12, sort: 'featured' }, controller.signal).catch(() => ({
        items: [] as ProductItem[],
      })),
    ])
      .then(([found, catalogRes]) => {
        setApiProduct(found);
        setApiCatalog(catalogRes.items);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setLoadError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [liveApi, slug, reloadNonce]);

  const product = liveApi ? apiProduct ?? undefined : mockProduct;

  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(
    product?.variants?.[0]
  );
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addingMain, setAddingMain] = useState(false);
  const [addingRelatedId, setAddingRelatedId] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    setSelectedVariant(product?.variants?.[0]);
    setSelectedImageIdx(0);
    setQuantity(1);
    setSuccessNotice(null);
    if (typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // Ignore in non-browser jsdom environments
      }
    }
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const source = liveApi ? apiCatalog : CATALOG_PRODUCTS;
    const sameCategory = source.filter(
      (p) => p.id !== product.id && p.categorySlug === product.categorySlug
    );
    const others = source.filter(
      (p) => p.id !== product.id && p.categorySlug !== product.categorySlug
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [apiCatalog, liveApi, product]);

  if (loading) {
    return (
      <StorefrontShell
        onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
        onSelectCategory={(cat) =>
          navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
        }
      >
        <LoadingSkeletonGrid />
      </StorefrontShell>
    );
  }

  if (loadError) {
    return (
      <StorefrontShell
        onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
        onSelectCategory={(cat) =>
          navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
        }
      >
        <ErrorBanner onRetry={() => setReloadNonce((n) => n + 1)} />
      </StorefrontShell>
    );
  }

  if (!product) {
    return (
      <StorefrontShell
        onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
        onSelectCategory={(cat) =>
          navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
        }
      >
        <EmptyState
          title="Product not found or unavailable"
          description="This item may have been removed or the URL is incorrect. Browse the verified catalog to find similar goods."
          onReset={() => navigate('/catalog')}
        />
      </StorefrontShell>
    );
  }

  const galleryImages =
    product.galleryUrls && product.galleryUrls.length > 0
      ? product.galleryUrls
      : product.imageUrl
        ? [product.imageUrl]
        : [];
  const activeImage = galleryImages[selectedImageIdx] ?? product.imageUrl;
  const outOfStock = product.stock <= 0;
  const categoryLabel =
    NAV_CATEGORIES.find((c) => c.slug === product.categorySlug)?.label ?? 'Catalog';
  const sellerProfile = VERIFIED_SELLERS.find(
    (s) => s.name === product.sellerName || s.name.startsWith(product.sellerName)
  );

  function handleAddMainToCart() {
    if (!product || outOfStock) return;
    setAddingMain(true);
    window.setTimeout(() => {
      addToCart(product, quantity, selectedVariant);
      setAddingMain(false);
      setSuccessNotice(
        `${quantity} × ${product.title}${selectedVariant ? ` (${selectedVariant})` : ''} added to Demo Cart.`
      );
    }, 180);
  }

  function handleAddRelated(item: ProductItem) {
    setAddingRelatedId(item.id);
    window.setTimeout(() => {
      addToCart(item, 1);
      setAddingRelatedId(null);
      setSuccessNotice(
        `${item.title} (${formatMoney(item.priceUsd, currency)} ${currency}) added to Demo Cart.`
      );
    }, 180);
  }

  return (
    <StorefrontShell
      activeCategory={product.categorySlug}
      onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
      onSelectCategory={(cat) =>
        navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
      }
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
        <Link to="/catalog">Catalog</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/catalog?category=${product.categorySlug}`}>{categoryLabel}</Link>
        <span aria-hidden="true">/</span>
        <span>{product.title}</span>
      </nav>

      <section className="nc-pdp-main nc-pdp-enter" aria-labelledby="pdp-title">
        <div className="nc-pdp-gallery">
          <div className="nc-pdp-stage">
            <FallbackImage
              src={activeImage}
              alt={product.title}
              fallbackKind={product.visualKind}
              fallbackTag={product.visualTag}
            />
          </div>

          {galleryImages.length > 0 && (
            <div className="nc-pdp-thumbs" role="group" aria-label="Product gallery thumbnails">
              {galleryImages.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  className={`nc-pdp-thumb-btn ${idx === selectedImageIdx ? 'is-active' : ''}`}
                  aria-label={`View image ${idx + 1} of ${product.title}`}
                  aria-pressed={idx === selectedImageIdx}
                  onClick={() => setSelectedImageIdx(idx)}
                >
                  <FallbackImage
                    src={imgUrl}
                    alt={`${product.title} view ${idx + 1}`}
                    fallbackKind={product.visualKind}
                    compact
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <Card padding="lg" className="nc-pdp-info-card">
          <div className="nc-pdp-badges">
            <Badge variant="brand">{product.visualTag}</Badge>
            <StockBadge stock={product.stock} />
            {product.sku && <Badge variant="neutral">SKU: {product.sku}</Badge>}
          </div>

          <h1 id="pdp-title" className="nc-pdp-title">
            {product.title}
          </h1>

          <div className="nc-pdp-meta-row">
            <Link
              to={`/catalog?seller=${encodeURIComponent(product.sellerName)}`}
              className="nc-pdp-seller-link"
            >
              Sold by <strong>{product.sellerName}</strong>
            </Link>
            <Badge variant="success" dot>
              Verified Seller
            </Badge>
            {product.rating !== undefined && (
              <RatingSummary rating={product.rating} reviewCount={product.reviewCount} />
            )}
          </div>

          <div className="nc-pdp-price-block">
            <span className="nc-pdp-price">
              {formatMoney(product.priceUsd, currency)}
            </span>
            <span className="nc-pdp-currency">{currency}</span>
          </div>

          {product.description && (
            <p className="nc-pdp-description">{product.description}</p>
          )}

          {product.variants && product.variants.length > 0 && (
            <div className="nc-pdp-control-group">
              <span className="nc-pdp-control-label">
                Finish / Edition: <strong>{selectedVariant}</strong>
              </span>
              <div className="nc-variant-list" role="group" aria-label="Select product variant">
                {product.variants.map((variant) => {
                  const active = selectedVariant === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      className={`nc-variant-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setSelectedVariant(variant)}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="nc-pdp-purchase-row">
            <div className="nc-pdp-qty-wrap">
              <span className="nc-pdp-control-label">Quantity</span>
              <div className="nc-qty-stepper" role="group" aria-label="Select quantity">
                <button
                  type="button"
                  className="nc-qty-btn"
                  disabled={outOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="nc-qty-val" data-testid="pdp-qty-value">
                  {outOfStock ? 0 : quantity}
                </span>
                <button
                  type="button"
                  className="nc-qty-btn"
                  disabled={outOfStock || quantity >= product.stock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              loading={addingMain}
              disabled={outOfStock}
              onClick={handleAddMainToCart}
            >
              {addingMain
                ? 'Adding to Demo Cart...'
                : outOfStock
                  ? 'Currently Unavailable — Out of Stock'
                  : `Add to Cart — ${formatMoney(product.priceUsd * quantity, currency)}`}
            </Button>
          </div>

          <Button
            type="button"
            variant={isProductSaved(product.id) ? 'soft' : 'secondary'}
            fullWidth
            loading={isWishlistPending(product.id)}
            aria-pressed={isProductSaved(product.id)}
            onClick={() => void toggleWishlist(product)}
          >
            <Heart
              size={16}
              fill={isProductSaved(product.id) ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{isProductSaved(product.id) ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
          </Button>

          <ul className="nc-pdp-trust-list">
            <li>
              <Truck size={16} aria-hidden="true" />
              <span>{product.shippingNote ?? 'Ships from verified independent studio'}</span>
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Seller verified through NexCart moderation approval gate</span>
            </li>
            <li>
              <LockKeyhole size={16} aria-hidden="true" />
              <span>Demo Checkout Mode — live payment processing is disabled</span>
            </li>
          </ul>
        </Card>
      </section>

      <RevealSection>
        <section className="nc-pdp-details-grid" aria-label="Specifications, seller, and reviews">
          <Card padding="md" className="nc-pdp-specs-card">
            <h2 className="nc-pdp-subhead">Specifications</h2>
            {product.specs && product.specs.length > 0 ? (
              <dl className="nc-specs-list">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="nc-specs-row">
                    <dt>{spec.label}</dt>
                    <dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="nc-pdp-muted">Standard studio specification sheet provided on dispatch.</p>
            )}

            <div className="nc-pdp-seller-box">
              <div className="nc-pdp-seller-box-head">
                <div>
                  <span className="nc-pdp-seller-eyebrow">VERIFIED STUDIO</span>
                  <h3 className="nc-pdp-seller-name">{product.sellerName}</h3>
                </div>
                <Badge variant="success" dot>
                  Approved
                </Badge>
              </div>
              <p className="nc-pdp-muted">
                {sellerProfile?.specialty ?? 'Curated independent workshop partner.'}
              </p>
              <div className="nc-pdp-seller-box-foot">
                <span className="nc-seller-location">
                  <MapPin size={13} aria-hidden="true" />
                  <span>{sellerProfile?.location ?? 'Global Fulfillment'}</span>
                </span>
                <Link
                  to={`/catalog?seller=${encodeURIComponent(product.sellerName)}`}
                  className="nc-section-link"
                >
                  View all studio items &rarr;
                </Link>
              </div>
            </div>
          </Card>

          <Card padding="md" className="nc-pdp-reviews-card">
            <div className="nc-pdp-reviews-head">
              <h2 className="nc-pdp-subhead">Verified Buyer Reviews</h2>
              {product.rating !== undefined && (
                <RatingSummary rating={product.rating} reviewCount={product.reviewCount} />
              )}
            </div>

            {product.reviews && product.reviews.length > 0 ? (
              <ul className="nc-reviews-list">
                {product.reviews.map((rev) => (
                  <li key={rev.id} className="nc-review-item">
                    <div className="nc-review-top">
                      <strong>{rev.title}</strong>
                      <RatingSummary rating={rev.rating} compact />
                    </div>
                    <p className="nc-review-body">{rev.comment}</p>
                    <div className="nc-review-meta">
                      <span>{rev.author}</span>
                      <span>&bull;</span>
                      <span>{rev.date}</span>
                      {rev.verifiedPurchase && (
                        <span className="nc-review-verified">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Verified Demo Review
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nc-pdp-muted">
                Verified-purchase reviews will populate here once customer orders are reviewed.
              </p>
            )}
          </Card>
        </section>
      </RevealSection>

      <RevealSection>
        <section className="nc-section" aria-labelledby="related-heading">
          <div className="nc-section-header">
            <div>
              <h2 id="related-heading" className="nc-section-title">
                Related Studio Pieces
              </h2>
              <p className="nc-section-subtitle">
                Complementary goods curated across NexCart verified makers.
              </p>
            </div>
            <Link to="/catalog" className="nc-section-link">
              Explore full catalog &rarr;
            </Link>
          </div>

          <div className="nc-products-grid">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                currency={currency}
                isAdding={addingRelatedId === item.id}
                onAddToCart={handleAddRelated}
              />
            ))}
          </div>
        </section>
      </RevealSection>
    </StorefrontShell>
  );
}
