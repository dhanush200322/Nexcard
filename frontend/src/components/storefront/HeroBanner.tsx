import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatMoney } from '../../data/mockStorefront';
import type { CurrencyCode, ProductVisualKind, SpotlightItem } from '../../types/storefront';
import { Badge, Button, FallbackImage, RatingSummary } from '../ui';
import './HeroBanner.css';

interface HeroStorySlide {
  id: string;
  tabLabel: string;
  eyebrow: string;
  slug: string;
  title: string;
  priceUsd: number;
  rating: number;
  reviewCount: number;
  imageUrl: string;
  imageAlt: string;
  fallbackKind: ProductVisualKind;
  companionSlug: string;
  companionTitle: string;
  companionPriceUsd: number;
  companionNote: string;
  companionImageUrl: string;
  companionKind: ProductVisualKind;
}

const HERO_STORY_SLIDES: HeroStorySlide[] = [
  {
    id: 'acoustic',
    tabLabel: '01 Acoustic',
    eyebrow: 'Flagship Release',
    slug: 'studio-wireless-headphones',
    title: 'Studio Wireless Headphones',
    priceUsd: 249,
    rating: 4.9,
    reviewCount: 128,
    imageUrl: '/images/products/prod-01-headphones.png',
    imageAlt: 'Curated studio wireless headphones on minimalist plinth',
    fallbackKind: 'headphones',
    companionSlug: 'ceramic-pour-over-set',
    companionTitle: 'Ceramic Pour-Over',
    companionPriceUsd: 74,
    companionNote: 'Low Stock',
    companionImageUrl: '/images/products/prod-07-pourover-set.png',
    companionKind: 'pourover',
  },
  {
    id: 'tactile',
    tabLabel: '02 Tactile',
    eyebrow: 'Small-Batch Craft',
    slug: 'ceramic-pour-over-set',
    title: 'Ceramic Pour-Over Set',
    priceUsd: 74,
    rating: 4.9,
    reviewCount: 86,
    imageUrl: '/images/products/prod-07-pourover-set.png',
    imageAlt: 'Hand-glazed ceramic pour-over coffee set',
    fallbackKind: 'pourover',
    companionSlug: 'ergonomic-task-lamp',
    companionTitle: 'Ergonomic Task Lamp',
    companionPriceUsd: 128,
    companionNote: 'In Stock',
    companionImageUrl: '/images/products/prod-04-task-lamp.png',
    companionKind: 'lamp',
  },
  {
    id: 'workspace',
    tabLabel: '03 Workspace',
    eyebrow: 'Architectural Light',
    slug: 'ergonomic-task-lamp',
    title: 'Ergonomic Task Lamp',
    priceUsd: 128,
    rating: 4.8,
    reviewCount: 94,
    imageUrl: '/images/products/prod-04-task-lamp.png',
    imageAlt: 'Minimalist architectural desk task lamp',
    fallbackKind: 'lamp',
    companionSlug: 'studio-wireless-headphones',
    companionTitle: 'Studio Headphones',
    companionPriceUsd: 249,
    companionNote: 'Top Rated',
    companionImageUrl: '/images/products/prod-01-headphones.png',
    companionKind: 'headphones',
  },
];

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
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_STORY_SLIDES.length);
    }, 5500);

    return () => window.clearInterval(timer);
  }, [paused]);

  const activeSlide = HERO_STORY_SLIDES[activeIndex];

  return (
    <section
      className="nc-card nc-hero"
      aria-labelledby="hero-heading"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="nc-hero-ambient" aria-hidden="true" />

      <div className="nc-hero-copy">
        <Badge variant="brand">
          <Sparkles size={12} aria-hidden="true" style={{ marginRight: '5px' }} />
          CURATED GLOBAL MARKETPLACE
        </Badge>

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
            <ArrowRight size={16} aria-hidden="true" />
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
        <div className="nc-hero-story-bar" role="group" aria-label="Featured story chapters">
          {HERO_STORY_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                className={`nc-hero-story-pill ${isActive ? 'is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setActiveIndex(idx)}
              >
                <span>{slide.tabLabel}</span>
                {isActive && !paused && <span className="nc-hero-story-progress" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="nc-hero-stage" key={activeSlide.id}>
          <div className="nc-hero-lifestyle-frame">
            <FallbackImage
              src={activeSlide.imageUrl}
              alt={activeSlide.imageAlt}
              fallbackKind={activeSlide.fallbackKind}
              eager
              className="nc-hero-lifestyle-img"
            />
          </div>

          <Link
            to={`/products/${activeSlide.slug}`}
            className="nc-hero-float-card nc-hero-float-card--top"
            aria-label={`${activeSlide.title} showcase`}
          >
            <span className="nc-float-eyebrow">{activeSlide.eyebrow}</span>
            <strong className="nc-float-title">{activeSlide.title}</strong>
            <span className="nc-float-row">
              <span className="nc-float-price">{formatMoney(activeSlide.priceUsd, currency)}</span>
              <RatingSummary
                rating={activeSlide.rating}
                reviewCount={activeSlide.reviewCount}
                compact
              />
            </span>
          </Link>

          <Link
            to={`/products/${activeSlide.companionSlug}`}
            className="nc-hero-float-card nc-hero-float-card--bottom"
            aria-label={
              activeSlide.companionSlug === 'ceramic-pour-over-set'
                ? 'Ceramic Pour-Over Set showcase'
                : `${activeSlide.companionTitle} showcase`
            }
          >
            <FallbackImage
              src={activeSlide.companionImageUrl}
              alt={activeSlide.companionTitle}
              fallbackKind={activeSlide.companionKind}
              compact
            />
            <span className="nc-float-mini-meta">
              <strong className="nc-float-title">{activeSlide.companionTitle}</strong>
              <span className="nc-float-sub">
                {formatMoney(activeSlide.companionPriceUsd, currency)} &bull;{' '}
                {activeSlide.companionNote}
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
