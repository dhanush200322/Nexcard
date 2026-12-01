import type { CategoryIconKey } from '../types/storefront';

export interface HierarchicalCategoryLike {
  id: string;
  slug: string;
  name: string;
  parentId?: string | null;
  isActive?: boolean;
  icon?: CategoryIconKey;
  subtitle?: string;
}

export interface CategoryTreeNode<T extends HierarchicalCategoryLike> {
  category: T;
  children: Array<CategoryTreeNode<T>>;
  depth: number;
}

/**
 * Returns all descendant IDs of `categoryId`, guarded against cycles.
 */
export function getDescendantCategoryIds<T extends HierarchicalCategoryLike>(
  categories: T[],
  categoryId: string
): Set<string> {
  const childrenByParent = new Map<string, string[]>();
  for (const cat of categories) {
    if (!cat.parentId) continue;
    const list = childrenByParent.get(cat.parentId) ?? [];
    list.push(cat.id);
    childrenByParent.set(cat.parentId, list);
  }

  const descendants = new Set<string>();
  const queue = [...(childrenByParent.get(categoryId) ?? [])];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (descendants.has(current) || current === categoryId) continue;
    descendants.add(current);
    const next = childrenByParent.get(current) ?? [];
    for (const childId of next) {
      if (!descendants.has(childId)) {
        queue.push(childId);
      }
    }
  }
  return descendants;
}

/**
 * Builds a deterministic category tree. Any category whose parent is missing
 * (for example, an inactive parent filtered out of public lists) is promoted
 * to root level so it remains reachable.
 */
export function buildCategoryTree<T extends HierarchicalCategoryLike>(
  categories: T[]
): Array<CategoryTreeNode<T>> {
  const byId = new Map<string, T>();
  for (const cat of categories) {
    byId.set(cat.id, cat);
  }

  const childrenMap = new Map<string, T[]>();
  const roots: T[] = [];

  for (const cat of categories) {
    if (cat.parentId && cat.parentId !== cat.id && byId.has(cat.parentId)) {
      const list = childrenMap.get(cat.parentId) ?? [];
      list.push(cat);
      childrenMap.set(cat.parentId, list);
    } else {
      roots.push(cat);
    }
  }

  const visited = new Set<string>();
  function toNode(cat: T, depth: number): CategoryTreeNode<T> {
    visited.add(cat.id);
    const childList = (childrenMap.get(cat.id) ?? []).filter((c) => !visited.has(c.id));
    return {
      category: cat,
      depth,
      children: childList.map((child) => toNode(child, depth + 1)),
    };
  }

  return roots.map((root) => toNode(root, 0));
}

/**
 * Flattens a category tree in pre-order traversal so parents immediately precede their children.
 */
export function flattenCategoryTree<T extends HierarchicalCategoryLike>(
  categories: T[]
): Array<{ category: T; depth: number }> {
  const result: Array<{ category: T; depth: number }> = [];
  function walk(nodes: Array<CategoryTreeNode<T>>) {
    for (const node of nodes) {
      result.push({ category: node.category, depth: node.depth });
      walk(node.children);
    }
  }
  walk(buildCategoryTree(categories));
  return result;
}

/**
 * Returns valid parent category candidates for create/edit forms:
 * excludes the category itself, all of its descendants, and inactive categories.
 */
export function getValidParentCandidates<T extends HierarchicalCategoryLike>(
  categories: T[],
  editingCategoryId?: string | null
): Array<{ category: T; depth: number }> {
  const excluded = new Set<string>();
  if (editingCategoryId) {
    excluded.add(editingCategoryId);
    for (const descId of getDescendantCategoryIds(categories, editingCategoryId)) {
      excluded.add(descId);
    }
  }

  return flattenCategoryTree(categories).filter(
    ({ category }) => !excluded.has(category.id) && category.isActive !== false
  );
}

/**
 * Resolves a category slug and all of its active descendant slugs for client-side filtering.
 */
export function resolveCategoryFilterSlugs<T extends HierarchicalCategoryLike>(
  categories: T[],
  slug: string
): Set<string> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized || normalized === 'all') {
    return new Set();
  }
  const target = categories.find((c) => c.slug.toLowerCase() === normalized);
  if (!target) {
    return new Set([normalized]);
  }
  const result = new Set<string>([target.slug.toLowerCase()]);
  const descIds = getDescendantCategoryIds(categories, target.id);
  for (const cat of categories) {
    if (descIds.has(cat.id)) {
      result.add(cat.slug.toLowerCase());
    }
  }
  return result;
}
