import { describe, expect, it } from 'vitest';
import {
  buildCategoryTree,
  flattenCategoryTree,
  getDescendantCategoryIds,
  getValidParentCandidates,
  resolveCategoryFilterSlugs,
  type HierarchicalCategoryLike,
} from './categoryHierarchy';

const SAMPLE_CATEGORIES: HierarchicalCategoryLike[] = [
  { id: 'c1', slug: 'electronics-tech', name: 'Electronics & Tech', parentId: null, isActive: true },
  { id: 'c2', slug: 'desk-lighting', name: 'Desk Lighting', parentId: 'c1', isActive: true },
  { id: 'c3', slug: 'task-lamps', name: 'Task Lamps', parentId: 'c2', isActive: true },
  { id: 'c4', slug: 'home-living', name: 'Home & Living', parentId: null, isActive: true },
  { id: 'c5', slug: 'archived-cat', name: 'Archived', parentId: null, isActive: false },
];

describe('categoryHierarchy utilities', () => {
  it('builds a nested tree and promotes orphaned categories safely', () => {
    const withOrphan: HierarchicalCategoryLike[] = [
      ...SAMPLE_CATEGORIES,
      { id: 'c6', slug: 'orphan', name: 'Orphan', parentId: 'missing-parent', isActive: true },
    ];
    const tree = buildCategoryTree(withOrphan);
    expect(tree.map((n) => n.category.slug)).toEqual([
      'electronics-tech',
      'home-living',
      'archived-cat',
      'orphan',
    ]);
    expect(tree[0].children[0].category.slug).toBe('desk-lighting');
    expect(tree[0].children[0].children[0].category.slug).toBe('task-lamps');
  });

  it('collects all descendant ids without infinite loops', () => {
    const desc = getDescendantCategoryIds(SAMPLE_CATEGORIES, 'c1');
    expect(Array.from(desc).sort()).toEqual(['c2', 'c3']);
  });

  it('excludes self, descendants, and inactive categories from valid parent options', () => {
    const validForC1 = getValidParentCandidates(SAMPLE_CATEGORIES, 'c1');
    expect(validForC1.map((x) => x.category.id)).toEqual(['c4']);

    const validForCreate = getValidParentCandidates(SAMPLE_CATEGORIES, null);
    expect(validForCreate.map((x) => x.category.id)).toEqual(['c1', 'c2', 'c3', 'c4']);
  });

  it('flattens tree in pre-order traversal with accurate depth', () => {
    const flat = flattenCategoryTree(SAMPLE_CATEGORIES);
    expect(flat.map((x) => [x.category.slug, x.depth])).toEqual([
      ['electronics-tech', 0],
      ['desk-lighting', 1],
      ['task-lamps', 2],
      ['home-living', 0],
      ['archived-cat', 0],
    ]);
  });

  it('resolves parent and descendant slugs for filtering', () => {
    const slugs = resolveCategoryFilterSlugs(SAMPLE_CATEGORIES, 'electronics-tech');
    expect(Array.from(slugs).sort()).toEqual([
      'desk-lighting',
      'electronics-tech',
      'task-lamps',
    ]);
  });
});
