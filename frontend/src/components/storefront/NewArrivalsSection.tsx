import { useState } from 'react';
import type { CurrencyCode, ProductItem } from '../../types/storefront';
import { ProductCard } from './ProductCard';
import './NewArrivalsSection.css';

interface NewArrivalsSectionProps {
  products: ProductItem[];
  currency: CurrencyCode;
  addingProductId: string | null;
  onAddToCart: (product: ProductItem) => void;
}

export function NewArrivalsSection({
  products,
  currency,
  addingProductId,
  onAddToCart,
}: NewArrivalsSectionProps) {
  const [showAll, setShowAll] = useState(false);

  if (products.length === 0) return null;

  const visibleProducts = showAll ? products : products.slice(0, 4);

  return (
    <section
      id="new-arrivals"
      className="nc-section nc-arrivals-band"
      aria-labelledby="new-arrivals-heading"
    >
      <div className="nc-section-header">
        <div>
          <h2 id="new-arrivals-heading" className="nc-section-title">
            New Arrivals &amp; Studio Drops
          </h2>
          <p className="nc-section-subtitle">
            Fresh releases across audio, architectural lighting, ceramics, and workspace essentials.
          </p>
        </div>
        {products.length > 4 && (
          <button
            type="button"
            className="nc-section-link"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll ? 'Show fewer arrivals' : `View all ${products.length} arrivals →`}
          </button>
        )}
      </div>

      <div className="nc-products-grid">
        {visibleProducts.map((product) => (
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
