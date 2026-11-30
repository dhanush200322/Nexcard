import { NAV_CATEGORIES } from '../../data/mockStorefront';
import './CategoryNav.css';

interface CategoryNavProps {
  activeCategory: string;
  onSelectCategory: (slug: string) => void;
}

export function CategoryNav({ activeCategory, onSelectCategory }: CategoryNavProps) {
  return (
    <nav className="nc-cat-nav" aria-label="Product categories">
      <div className="nc-container nc-cat-nav-inner">
        {NAV_CATEGORIES.map((category) => {
          const isActive = activeCategory === category.slug;
          return (
            <button
              key={category.slug}
              type="button"
              className={`nc-cat-pill ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectCategory(category.slug)}
            >
              {category.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
