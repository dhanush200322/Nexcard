import { ArrowUpRight, Headphones, Home, Laptop, Monitor } from 'lucide-react';
import type { CategoryIconKey, CategoryItem } from '../../types/storefront';
import { FallbackImage } from '../ui';
import './CategoryGrid.css';

interface CategoryGridProps {
  categories: CategoryItem[];
  onSelectCategory: (slug: string) => void;
  onViewAll: () => void;
}

const ICON_MAP: Record<CategoryIconKey, typeof Laptop> = {
  tech: Laptop,
  home: Home,
  audio: Headphones,
  desk: Monitor,
};

export function CategoryGrid({
  categories,
  onSelectCategory,
  onViewAll,
}: CategoryGridProps) {
  return (
    <section id="shop-by-category" className="nc-section" aria-labelledby="cat-heading">
      <div className="nc-section-header">
        <div>
          <h2 id="cat-heading" className="nc-section-title">
            Shop by Category
          </h2>
          <p className="nc-section-subtitle">
            Explore curated collections vetted for build quality and transparent origin.
          </p>
        </div>
        <button type="button" className="nc-section-link" onClick={onViewAll}>
          View all categories &rarr;
        </button>
      </div>

      <div className="nc-category-grid">
        {categories.map((cat) => {
          const IconComponent = ICON_MAP[cat.icon];
          return (
            <button
              key={cat.id}
              type="button"
              className="nc-card nc-category-card"
              onClick={() => onSelectCategory(cat.slug)}
            >
              <div className="nc-category-thumb">
                <FallbackImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  fallbackKind={
                    cat.icon === 'tech'
                      ? 'lamp'
                      : cat.icon === 'home'
                        ? 'pourover'
                        : cat.icon === 'audio'
                          ? 'headphones'
                          : 'deskpad'
                  }
                />
              </div>

              <div className="nc-category-body">
                <div className="nc-category-top-row">
                  <span className="nc-category-icon-box" aria-hidden="true">
                    <IconComponent size={15} />
                  </span>
                  <ArrowUpRight size={16} className="nc-category-arrow" aria-hidden="true" />
                </div>
                <span className="nc-category-name">{cat.name}</span>
                {cat.subtitle && (
                  <span className="nc-category-sub">{cat.subtitle}</span>
                )}
                <div className="nc-category-footer">
                  <span className="nc-category-meta">
                    {cat.itemCount} curated items &bull; {cat.verified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
