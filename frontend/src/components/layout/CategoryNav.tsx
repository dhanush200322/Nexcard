import { useEffect, useMemo, useState } from 'react';
import { NAV_CATEGORIES } from '../../data/mockStorefront';
import { isLiveCatalogEnabled } from '../../services/apiContract';
import { fetchCategories } from '../../services/catalogApi';
import type { CategoryItem } from '../../types/storefront';
import { buildCategoryTree } from '../../utils/categoryHierarchy';
import './CategoryNav.css';

interface CategoryNavProps {
  activeCategory: string;
  onSelectCategory: (slug: string) => void;
  categories?: CategoryItem[];
}

export function CategoryNav({
  activeCategory,
  onSelectCategory,
  categories: providedCategories,
}: CategoryNavProps) {
  const liveApi = isLiveCatalogEnabled();
  const [fetchedCategories, setFetchedCategories] = useState<CategoryItem[]>([]);

  useEffect(() => {
    if (providedCategories || !liveApi) return;
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then((list) => setFetchedCategories(list))
      .catch(() => {
        // Falls back to static NAV_CATEGORIES if category prefetch fails
      });
    return () => controller.abort();
  }, [liveApi, providedCategories]);

  const effectiveCategories = providedCategories ?? fetchedCategories;

  const { rootItems, activeParentNode, childPills } = useMemo(() => {
    if (effectiveCategories.length === 0) {
      return {
        rootItems: NAV_CATEGORIES,
        activeParentNode: null,
        childPills: [] as CategoryItem[],
      };
    }

    const tree = buildCategoryTree(effectiveCategories);
    const bySlug = new Map(effectiveCategories.map((c) => [c.slug, c]));
    const activeCat = bySlug.get(activeCategory);

    let parentNode = tree.find((node) => node.category.slug === activeCategory) ?? null;
    if (!parentNode && activeCat?.parentId) {
      parentNode =
        tree.find(
          (node) =>
            node.category.id === activeCat.parentId ||
            node.children.some((c) => c.category.slug === activeCategory)
        ) ?? null;
    }

    const roots = [
      { slug: 'all', label: 'All Categories' },
      ...tree.map((node) => ({
        slug: node.category.slug,
        label: node.category.name,
      })),
    ];

    const children = parentNode ? parentNode.children.map((n) => n.category) : [];
    return {
      rootItems: roots,
      activeParentNode: parentNode,
      childPills: children,
    };
  }, [activeCategory, effectiveCategories]);

  return (
    <nav className="nc-cat-nav" aria-label="Product categories">
      <div className="nc-container nc-cat-nav-inner">
        {rootItems.map((category) => {
          const isExactActive = activeCategory === category.slug;
          const isParentOfActive =
            !isExactActive && activeParentNode?.category.slug === category.slug;
          const isActive = isExactActive || isParentOfActive;

          return (
            <button
              key={category.slug}
              type="button"
              className={`nc-cat-pill ${isActive ? 'is-active' : ''}`}
              aria-current={isExactActive ? 'page' : undefined}
              onClick={() => onSelectCategory(category.slug)}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      {activeParentNode && childPills.length > 0 && (
        <div
          className="nc-container nc-cat-subnav"
          role="region"
          aria-label={`${activeParentNode.category.name} subcategories`}
        >
          <button
            type="button"
            className={`nc-cat-subpill ${
              activeCategory === activeParentNode.category.slug ? 'is-active' : ''
            }`}
            onClick={() => onSelectCategory(activeParentNode.category.slug)}
          >
            All {activeParentNode.category.name}
          </button>
          {childPills.map((child) => {
            const isActive = activeCategory === child.slug;
            return (
              <button
                key={child.id}
                type="button"
                className={`nc-cat-subpill ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectCategory(child.slug)}
              >
                {child.name}
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
