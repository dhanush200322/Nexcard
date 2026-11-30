import { ArrowRight, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../../context/useMarketplace';
import { formatMoney } from '../../data/mockStorefront';
import type { CurrencyCode, ProductItem } from '../../types/storefront';
import { Button, FallbackImage, RatingSummary } from '../ui';
import { StockBadge } from './StockBadge';
import './ProductCard.css';

interface ProductCardProps {
  product: ProductItem;
  currency: CurrencyCode;
  isAdding?: boolean;
  onAddToCart: (product: ProductItem) => void;
}

export function ProductCard({
  product,
  currency,
  isAdding = false,
  onAddToCart,
}: ProductCardProps) {
  const { isProductSaved, isWishlistPending, toggleWishlist } = useMarketplace();
  const outOfStock = product.stock <= 0;
  const detailUrl = `/products/${product.slug}`;
  const variantCount = product.variants?.length ?? 0;
  const saved = isProductSaved(product.id);
  const savingWishlist = isWishlistPending(product.id);

  return (
    <article className="nc-card nc-product-card">
      <div className="nc-product-media-wrap">
        <Link to={detailUrl} className="nc-product-media" aria-label={`View ${product.title}`}>
          <FallbackImage
            src={product.imageUrl}
            alt={product.title}
            fallbackKind={product.visualKind}
          />
          <span className="nc-product-hover-reveal" aria-hidden="true">
            <span>
              {variantCount > 1 ? `${variantCount} finishes` : 'Studio piece'}
            </span>
            <span className="nc-product-reveal-cta">
              View details <ArrowRight size={13} />
            </span>
          </span>
        </Link>
        <button
          type="button"
          className={`nc-wishlist-icon-btn ${saved ? 'is-saved' : ''}`}
          aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          aria-pressed={saved}
          disabled={savingWishlist}
          onClick={() => void toggleWishlist(product)}
        >
          <Heart size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <div className="nc-product-body">
        <div className="nc-product-meta">
          <div className="nc-product-seller-row">
            <span className="nc-product-seller">{product.sellerName}</span>
            {product.rating !== undefined && (
              <RatingSummary rating={product.rating} reviewCount={product.reviewCount} compact />
            )}
          </div>
          <h3 className="nc-product-title">
            <Link to={detailUrl} className="nc-product-title-link">
              {product.title}
            </Link>
          </h3>
          {product.variants && product.variants.length > 0 && (
            <span className="nc-product-variant">{product.variants[0]}</span>
          )}
        </div>

        <div className="nc-product-price-row">
          <span className="nc-product-price">{formatMoney(product.priceUsd, currency)}</span>
          <StockBadge stock={product.stock} />
        </div>

        <Button
          variant="primary"
          fullWidth
          loading={isAdding}
          disabled={outOfStock}
          onClick={() => onAddToCart(product)}
        >
          {isAdding
            ? 'Adding to Demo Cart...'
            : outOfStock
              ? 'Out of Stock'
              : 'Add to Cart'}
        </Button>
      </div>
    </article>
  );
}
