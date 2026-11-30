import { Link } from 'react-router-dom';
import type { CurrencyCode, ProductItem } from '../../types/storefront';
import { ProductCard } from './ProductCard';
import './FeaturedProductsGrid.css';

interface FeaturedProductsGridProps {
  products: ProductItem[];
  currency: CurrencyCode;
  addingProductId: string | null;
  onAddToCart: (product: ProductItem) => void;
  onBrowseAll: () => void;
}

export function FeaturedProductsGrid({
  products,
  currency,
  addingProductId,
  onAddToCart,
  onBrowseAll,
}: FeaturedProductsGridProps) {
  return (
    <section
      id="featured-products"
      className="nc-section"
      aria-labelledby="featured-products-heading"
    >
      <div className="nc-section-header">
        <div>
          <h2 id="featured-products-heading" className="nc-section-title">
            Featured Products
          </h2>
          <p className="nc-section-subtitle">
            Signature pieces selected from verified independent workshops.
          </p>
        </div>
        <Link to="/catalog" className="nc-section-link" onClick={onBrowseAll}>
          Browse full catalog &rarr;
        </Link>
      </div>

      <div className="nc-products-grid">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            currency={currency}
            isAdding={addingProductId === product.id}
            onAddToCart={onAddToCart}
          />
        ))}
      </div>
    </section>
  );
}
