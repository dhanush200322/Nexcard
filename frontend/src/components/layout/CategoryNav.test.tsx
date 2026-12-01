import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CategoryItem } from '../../types/storefront';
import { CategoryNav } from './CategoryNav';

const HIERARCHICAL_CATEGORIES: CategoryItem[] = [
  {
    id: 'root-1',
    slug: 'electronics-tech',
    name: 'Electronics & Tech',
    parentId: null,
    itemCount: 10,
    verified: true,
    icon: 'tech',
  },
  {
    id: 'child-1',
    slug: 'desk-lighting',
    name: 'Desk Lighting',
    parentId: 'root-1',
    itemCount: 4,
    verified: true,
    icon: 'tech',
  },
  {
    id: 'root-2',
    slug: 'home-living',
    name: 'Home & Living',
    parentId: null,
    itemCount: 8,
    verified: true,
    icon: 'home',
  },
];

describe('CategoryNav', () => {
  it('displays root categories and reveals child categories when parent or child is active', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <CategoryNav
        activeCategory="all"
        onSelectCategory={onSelect}
        categories={HIERARCHICAL_CATEGORIES}
      />
    );

    expect(screen.getByRole('button', { name: 'All Categories' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Electronics & Tech' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home & Living' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Desk Lighting' })).not.toBeInTheDocument();

    rerender(
      <CategoryNav
        activeCategory="electronics-tech"
        onSelectCategory={onSelect}
        categories={HIERARCHICAL_CATEGORIES}
      />
    );

    expect(
      screen.getByRole('region', { name: 'Electronics & Tech subcategories' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All Electronics & Tech' })).toBeInTheDocument();
    const childButton = screen.getByRole('button', { name: 'Desk Lighting' });
    expect(childButton).toBeInTheDocument();

    fireEvent.click(childButton);
    expect(onSelect).toHaveBeenCalledWith('desk-lighting');
  });
});
