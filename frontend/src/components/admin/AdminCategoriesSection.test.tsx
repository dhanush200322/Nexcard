import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminCategoriesSection } from './AdminCategoriesSection';
import * as sellerAdminApi from '../../services/sellerAdminApi';

vi.mock('../../services/sellerAdminApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/sellerAdminApi')>();
  return {
    ...actual,
    fetchAdminCategories: vi.fn(),
    createAdminCategory: vi.fn(),
    updateAdminCategory: vi.fn(),
    deleteAdminCategory: vi.fn(),
  };
});

const MOCK_CATEGORIES: sellerAdminApi.AdminCategoryDto[] = [
  {
    _id: 'cat-root',
    id: 'cat-root',
    slug: 'electronics-tech',
    name: 'Electronics & Tech',
    parentId: null,
    parentName: null,
    childCount: 1,
    productCount: 2,
    itemCount: 2,
    verified: true,
    icon: 'tech',
    isActive: true,
  },
  {
    _id: 'cat-child',
    id: 'cat-child',
    slug: 'desk-lighting',
    name: 'Desk Lighting',
    parentId: 'cat-root',
    parentName: 'Electronics & Tech',
    childCount: 0,
    productCount: 0,
    itemCount: 0,
    verified: true,
    icon: 'tech',
    isActive: true,
  },
  {
    _id: 'cat-home',
    id: 'cat-home',
    slug: 'home-living',
    name: 'Home & Living',
    parentId: null,
    parentName: null,
    childCount: 0,
    productCount: 0,
    itemCount: 0,
    verified: true,
    icon: 'home',
    isActive: true,
  },
];

describe('AdminCategoriesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, error, and hierarchical category list states', async () => {
    vi.mocked(sellerAdminApi.fetchAdminCategories).mockRejectedValueOnce(new Error('Network error'));

    const { rerender } = render(
      <AdminCategoriesSection
        token="admin-token"
        onSuccessNotice={vi.fn()}
        onErrorNotice={vi.fn()}
      />
    );

    expect(screen.getByText(/Loading category hierarchy/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });

    vi.mocked(sellerAdminApi.fetchAdminCategories).mockResolvedValueOnce(MOCK_CATEGORIES);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Electronics & Tech')).toBeInTheDocument();
      expect(screen.getByText('Desk Lighting')).toBeInTheDocument();
      expect(screen.getByText('Child of Electronics & Tech')).toBeInTheDocument();
    });

    rerender(
      <AdminCategoriesSection
        token="admin-token"
        onSuccessNotice={vi.fn()}
        onErrorNotice={vi.fn()}
      />
    );
  });

  it('excludes self and descendants from parent selector when editing and validates name', async () => {
    vi.mocked(sellerAdminApi.fetchAdminCategories).mockResolvedValue(MOCK_CATEGORIES);

    render(
      <AdminCategoriesSection
        token="admin-token"
        onSuccessNotice={vi.fn()}
        onErrorNotice={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Electronics & Tech')).toBeInTheDocument();
    });

    // Edit the root category ('Electronics & Tech')
    const editButtons = screen.getAllByRole('button', { name: /^Edit$/i });
    fireEvent.click(editButtons[0]);

    const parentSelect = screen.getByLabelText(/Parent Category/i) as HTMLSelectElement;
    const optionLabels = Array.from(parentSelect.options).map((o) => o.textContent);

    expect(optionLabels).toContain('None (Root Category)');
    expect(optionLabels).toContain('Home & Living');
    // Self ('Electronics & Tech') and descendant ('Desk Lighting') must be excluded
    expect(optionLabels.some((l) => l?.includes('Electronics & Tech'))).toBe(false);
    expect(optionLabels.some((l) => l?.includes('Desk Lighting'))).toBe(false);

    // Validation on too-short name
    fireEvent.change(screen.getByLabelText(/Category Name/i), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 2 characters/i);
  });

  it('creates a child category and passes parentId to API', async () => {
    vi.mocked(sellerAdminApi.fetchAdminCategories).mockResolvedValue(MOCK_CATEGORIES);
    vi.mocked(sellerAdminApi.createAdminCategory).mockResolvedValue({
      ...MOCK_CATEGORIES[1],
      id: 'cat-new',
      name: 'Task Lamps',
      slug: 'task-lamps',
    });

    const onSuccessNotice = vi.fn();
    render(
      <AdminCategoriesSection
        token="admin-token"
        onSuccessNotice={onSuccessNotice}
        onErrorNotice={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /New Category/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /New Category/i }));
    fireEvent.change(screen.getByLabelText(/Category Name/i), {
      target: { value: 'Task Lamps' },
    });
    fireEvent.change(screen.getByLabelText(/Parent Category/i), {
      target: { value: 'cat-root' },
    });
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Create Category$/i }));

    await waitFor(() => {
      expect(sellerAdminApi.createAdminCategory).toHaveBeenCalledWith(
        'admin-token',
        expect.objectContaining({
          name: 'Task Lamps',
          parentId: 'cat-root',
        })
      );
      expect(onSuccessNotice).toHaveBeenCalledWith('Created category "Task Lamps".');
    });
  });
});
