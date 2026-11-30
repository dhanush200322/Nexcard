import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../data/mockStorefront';
import type { CurrencyCode, SpotlightItem } from '../../types/storefront';
import { Badge, Button, FallbackImage, RatingSummary } from '../ui';
import './HeroBanner.css';

interface HeroBannerProps {
  spotlight: SpotlightItem;
  currency: CurrencyCode;
  onExploreCatalog: () => void;
  onBrowseCategories: () => void;
}

export function HeroBanner({
  spotlight,
  currency,
  onExploreCatalog,
  onBrowseCategories,
}: HeroBannerProps) {
  return (
    <section className="nc-card nc-hero" aria-labelledby="hero-heading">
      <div className="nc-hero-copy">
        <Badge variant="brand">CURATED GLOBAL MARKETPLACE</Badge>

        <h1 id="hero-heading" className="nc-hero-title">
          Curated goods from verified independent sellers.
        </h1>

        <p className="nc-hero-subtitle">
          Discover small-batch electronics, acoustic studio gear, and tactile home
          objects with transparent stock availability and multi-currency pricing.
        </p>

        <div className="nc-hero-ctas">
          <Button variant="primary" size="lg" onClick={onExploreCatalog}>
            <span>Explore Featured Catalog</span>
          </Button>
          <Button variant="secondary" size="lg" onClick={onBrowseCategories}>
            <span>Browse Categories</span>
          </Button>
        </div>

        <ul className="nc-hero-metrics" aria-label="Marketplace highlights">
          <li>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>12 Curated Studio Pieces</span>
          </li>
          <li>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>4 Verified Global Makers</span>
          </li>
          <li>
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>USD &bull; EUR &bull; GBP</span>
          </li>
        </ul>
      </div>

      <div className="nc-hero-media">
        <div className="nc-hero-stage">
          <div className="nc-hero-lifestyle-frame">
            <FallbackImage
              src="/images/products/prod-01-headphones.png"
              alt="Curated studio wireless headphones on minimalist plinth"
              fallbackKind="headphones"
              eager
              className="nc-hero-lifestyle-img"
            />
          </div>

          <Link
            to="/products/studio-wireless-headphones"
            className="nc-hero-float-card nc-hero-float-card--top"
            aria-label="Studio Wireless Headphones showcase"
          >
            <span className="nc-float-eyebrow">Flagship Release</span>
            <strong className="nc-float-title">Studio Wireless Headphones</strong>
            <span className="nc-float-row">
              <span className="nc-float-price">{formatMoney(249, currency)}</span>
              <RatingSummary rating={4.9} reviewCount={128} compact />
            </span>
          </Link>

          <Link
            to="/products/ceramic-pour-over-set"
            className="nc-hero-float-card nc-hero-float-card--bottom"
            aria-label="Ceramic Pour-Over Set showcase"
          >
            <FallbackImage
              src="/images/products/prod-07-pourover-set.png"
              alt="Ceramic Pour-Over Set"
              fallbackKind="pourover"
              compact
            />
            <span className="nc-float-mini-meta">
              <strong className="nc-float-title">Ceramic Pour-Over</strong>
              <span className="nc-float-sub">
                {formatMoney(74, currency)} &bull; Low Stock
              </span>
            </span>
          </Link>
        </div>

        <aside className="nc-spotlight" aria-label="Featured seller spotlight">
          <div className="nc-spotlight-header">
            <span className="nc-spotlight-label">FEATURED SELLER SPOTLIGHT</span>
            {spotlight.verified && (
              <Badge variant="success" dot>
                Verified Seller
              </Badge>
            )}
          </div>

          <div className="nc-spotlight-card">
            <FallbackImage
              src={spotlight.imageUrl}
              alt={spotlight.title}
              fallbackKind={spotlight.visualKind}
              compact
            />
            <div className="nc-spotlight-meta">
              <span className="nc-spotlight-seller">{spotlight.sellerName}</span>
              <h2 className="nc-spotlight-title">{spotlight.title}</h2>
              <div className="nc-spotlight-bottom">
                <p className="nc-spotlight-price">
                  {formatMoney(spotlight.priceUsd, currency)} {currency} &bull;{' '}
                  {spotlight.inStock ? 'In Stock' : 'Out of Stock'}
                </p>
                <Link
                  to={`/products/${spotlight.slug ?? 'merino-wool-desk-pad'}`}
                  className="nc-spotlight-link"
                >
                  <span>Inspect</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
