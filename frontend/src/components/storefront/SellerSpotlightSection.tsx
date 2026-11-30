import { MapPin } from 'lucide-react';
import type { SellerShowcaseItem } from '../../types/storefront';
import { Badge, FallbackImage, RatingSummary } from '../ui';
import './SellerSpotlightSection.css';

interface SellerSpotlightSectionProps {
  sellers: SellerShowcaseItem[];
  onFilterBySeller: (sellerName: string) => void;
}

export function SellerSpotlightSection({
  sellers,
  onFilterBySeller,
}: SellerSpotlightSectionProps) {
  return (
    <section
      id="verified-sellers"
      className="nc-section"
      aria-labelledby="verified-sellers-heading"
    >
      <div className="nc-section-header">
        <div>
          <h2 id="verified-sellers-heading" className="nc-section-title">
            Verified Makers &amp; Studios
          </h2>
          <p className="nc-section-subtitle">
            Every seller passes NexCart moderation review before publishing products.
          </p>
        </div>
        <Badge variant="success" dot>
          Admin-Verified Partners
        </Badge>
      </div>

      <div className="nc-sellers-grid">
        {sellers.map((seller) => (
          <article key={seller.id} className="nc-card nc-seller-card">
            <div className="nc-seller-card-media">
              <FallbackImage
                src={seller.previewImageUrl}
                alt={seller.name}
                fallbackKind={seller.fallbackKind}
              />
              <span className="nc-seller-location-pill">
                <MapPin size={11} aria-hidden="true" />
                <span>{seller.location}</span>
              </span>
            </div>

            <div className="nc-seller-card-body">
              <div className="nc-seller-card-head">
                <h3 className="nc-seller-card-name">{seller.name}</h3>
                <RatingSummary rating={seller.rating} compact />
              </div>

              <p className="nc-seller-specialty">{seller.specialty}</p>

              <div className="nc-seller-card-footer">
                <span className="nc-seller-count">{seller.productCount} listed items</span>
                <button
                  type="button"
                  className="nc-section-link"
                  onClick={() => onFilterBySeller(seller.name)}
                >
                  Explore studio &rarr;
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
