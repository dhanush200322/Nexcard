import { useEffect } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
} from '../components/states/SystemStates';
import { StockBadge } from '../components/storefront/StockBadge';
import { Badge, Button, Card, FallbackImage } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import type { ProductItem } from '../types/storefront';
import './WishlistPage.css';

export function WishlistPage() {
  const navigate = useNavigate();
  const {
    authToken,
    openAuthModal,
    wishlistItems,
    wishlistLoading,
    wishlistError,
    refreshWishlist,
    removeFromWishlist,
    isWishlistPending,
    addToCart,
    formatPrice,
  } = useMarketplace();

  useEffect(() => {
    if (authToken) {
      void refreshWishlist();
    }
  }, [authToken, refreshWishlist]);

  function handleMoveToCart(item: (typeof wishlistItems)[number]) {
    if (!item.available || item.stock <= 0) return;
    const productPayload: ProductItem = {
      id: item.productId,
      slug: item.slug,
      title: item.title,
      sellerName: item.sellerName,
      categorySlug: item.categorySlug,
      priceUsd: item.priceUsd,
      stock: item.stock,
      visualKind: item.visualKind,
      visualTag: item.visualTag,
      imageUrl: item.imageUrl,
      variants: item.variants,
    };
    addToCart(productPayload, 1, item.variants?.[0]);
  }

  return (
    <StorefrontShell
      onSearchSubmit={(q) =>
        navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')
      }
      onSelectCategory={(cat) =>
        navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
      }
      showCategoryNav={false}
    >
      <nav className="nc-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Wishlist</span>
      </nav>

      <header className="nc-wishlist-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">Saved Items &amp; Wishlist</h1>
          <p className="nc-catalog-count">
            Keep track of curated pieces you love and move them to your cart whenever you&apos;re ready.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/catalog')}>
          Browse Catalog
        </Button>
      </header>

      {!authToken ? (
        <Card padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '520px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--nc-brand-primary)' }}>
              <Heart size={20} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: '18px' }}>Sign in to view your saved items</h2>
            </div>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
              Your wishlist is securely synced to your NexCart account so your saved products stay with you across sessions.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
              <Button variant="primary" onClick={openAuthModal}>
                Sign In to Save &amp; View Wishlist
              </Button>
              <Button variant="secondary" onClick={() => navigate('/catalog')}>
                Explore Catalog
              </Button>
            </div>
          </div>
        </Card>
      ) : wishlistLoading ? (
        <LoadingSkeletonGrid />
      ) : wishlistError ? (
        <ErrorBanner onRetry={() => void refreshWishlist()} />
      ) : wishlistItems.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Tap the heart icon on any product card or product page to save favorites here for later."
          actionLabel="Browse Catalog"
          onReset={() => navigate('/catalog')}
        />
      ) : (
        <section className="nc-wishlist-grid" aria-label="Saved products">
          {wishlistItems.map((item) => {
            const removing = isWishlistPending(item.productId);
            const canAdd = item.available && item.stock > 0;
            const detailUrl = item.slug ? `/products/${item.slug}` : '/catalog';

            return (
              <Card key={item.id} className="nc-wishlist-card">
                {item.available && item.slug ? (
                  <Link
                    to={detailUrl}
                    className="nc-wishlist-media"
                    aria-label={`View ${item.title}`}
                  >
                    <FallbackImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackKind={item.visualKind}
                    />
                  </Link>
                ) : (
                  <div className="nc-wishlist-media">
                    <FallbackImage
                      src={item.imageUrl}
                      alt={item.title}
                      fallbackKind={item.visualKind}
                    />
                  </div>
                )}

                <div className="nc-wishlist-body">
                  <div>
                    <span className="nc-wishlist-seller">{item.sellerName}</span>
                    <h2 className="nc-wishlist-title">
                      {item.available && item.slug ? (
                        <Link to={detailUrl}>{item.title}</Link>
                      ) : (
                        item.title
                      )}
                    </h2>
                  </div>

                  <div className="nc-wishlist-price-row">
                    <span className="nc-wishlist-price">
                      {item.available ? formatPrice(item.priceUsd) : 'Unavailable'}
                    </span>
                    {item.available ? (
                      <StockBadge stock={item.stock} />
                    ) : (
                      <Badge variant="warning">Unavailable</Badge>
                    )}
                  </div>

                  <div className="nc-wishlist-actions">
                    <Button
                      variant="primary"
                      fullWidth
                      disabled={!canAdd}
                      onClick={() => handleMoveToCart(item)}
                    >
                      {!item.available
                        ? 'Listing Unavailable'
                        : item.stock <= 0
                          ? 'Out of Stock'
                          : 'Add to Cart'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      fullWidth
                      loading={removing}
                      aria-label={`Remove ${item.title} from wishlist`}
                      onClick={() => void removeFromWishlist(item.productId)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Remove</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      )}
    </StorefrontShell>
  );
}
