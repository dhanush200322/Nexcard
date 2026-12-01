import { NAV_CATEGORIES } from '../../data/mockStorefront';
import type { CategoryItem } from '../../types/storefront';
import { flattenCategoryTree } from '../../utils/categoryHierarchy';
import { Button, Input, Select } from '../ui';
import './FilterSidebar.css';

export interface CatalogFilterValues {
  category: string;
  seller: string;
  minPrice: string;
  maxPrice: string;
  stock: 'all' | 'in_stock' | 'low_stock';
}

interface FilterSidebarProps {
  filters: CatalogFilterValues;
  categories?: CategoryItem[];
  sellers: string[];
  onChange: (patch: Partial<CatalogFilterValues>) => void;
  onClearAll: () => void;
  hasActiveFilters: boolean;
}

const PRICE_PRESETS: Array<{ label: string; min: string; max: string }> = [
  { label: 'Under $75', min: '', max: '75' },
  { label: '$75–$150', min: '75', max: '150' },
  { label: '$150+', min: '150', max: '' },
];

export function FilterSidebar({
  filters,
  categories = [],
  sellers,
  onChange,
  onClearAll,
  hasActiveFilters,
}: FilterSidebarProps) {
  const categoryOptions =
    categories.length > 0
      ? [
          { slug: 'all', label: 'All Categories', depth: 0 },
          ...flattenCategoryTree(categories).map(({ category, depth }) => ({
            slug: category.slug,
            label: category.name,
            depth,
          })),
        ]
      : NAV_CATEGORIES.slice(0, 5).map((cat) => ({
          slug: cat.slug,
          label: cat.label,
          depth: 0,
        }));

  return (
    <div className="nc-filter-sidebar">
      <div className="nc-filter-header">
        <h2 className="nc-filter-title">Filters</h2>
        {hasActiveFilters && (
          <button
            type="button"
            className="nc-section-link"
            onClick={onClearAll}
          >
            Clear all
          </button>
        )}
      </div>

      <div className="nc-filter-group">
        <h3 className="nc-filter-group-title">Category</h3>
        <ul className="nc-filter-radio-list">
          {categoryOptions.map((cat) => {
            const active = filters.category === cat.slug;
            return (
              <li key={cat.slug}>
                <button
                  type="button"
                  className={`nc-filter-option ${cat.depth > 0 ? 'nc-filter-option-child' : ''} ${
                    active ? 'is-active' : ''
                  }`}
                  style={
                    cat.depth > 0
                      ? { paddingLeft: `${10 + Math.min(cat.depth, 3) * 14}px` }
                      : undefined
                  }
                  aria-pressed={active}
                  onClick={() => onChange({ category: cat.slug })}
                >
                  {cat.depth > 0 ? `↳ ${cat.label}` : cat.label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="nc-filter-group">
        <Select
          label="Verified Seller"
          value={filters.seller}
          onChange={(e) => onChange({ seller: e.target.value })}
          options={[
            { value: 'all', label: 'All Verified Makers' },
            ...sellers.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>

      <div className="nc-filter-group">
        <h3 className="nc-filter-group-title">Price Range (USD)</h3>
        <div className="nc-price-inputs">
          <Input
            label="Min"
            type="number"
            min={0}
            placeholder="0"
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
          />
          <Input
            label="Max"
            type="number"
            min={0}
            placeholder="300"
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
          />
        </div>
        <div className="nc-price-presets" role="group" aria-label="Quick price range presets">
          {PRICE_PRESETS.map((preset) => {
            const active =
              filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                className={`nc-preset-chip ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() =>
                  onChange(
                    active
                      ? { minPrice: '', maxPrice: '' }
                      : { minPrice: preset.min, maxPrice: preset.max }
                  )
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="nc-filter-group">
        <Select
          label="Availability"
          value={filters.stock}
          onChange={(e) =>
            onChange({ stock: e.target.value as CatalogFilterValues['stock'] })
          }
          options={[
            { value: 'all', label: 'All Items (incl. Out of Stock)' },
            { value: 'in_stock', label: 'In Stock Only' },
            { value: 'low_stock', label: 'Low Stock (1–5 units)' },
          ]}
        />
      </div>

      {hasActiveFilters && (
        <Button variant="secondary" fullWidth size="sm" onClick={onClearAll}>
          Clear all filters
        </Button>
      )}
    </div>
  );
}
