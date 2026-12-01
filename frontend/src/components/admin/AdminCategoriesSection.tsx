import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
  type AdminCategoryDto,
} from '../../services/sellerAdminApi';
import {
  flattenCategoryTree,
  getValidParentCandidates,
} from '../../utils/categoryHierarchy';
import { EmptyState, ErrorBanner } from '../states/SystemStates';
import { Badge, Button, Card, Input, Modal, Select } from '../ui';

interface AdminCategoriesSectionProps {
  token: string;
  onSuccessNotice: (message: string) => void;
  onErrorNotice: (message: string) => void;
  onAuditChanged?: () => void;
}

const ICON_OPTIONS = [
  { value: 'tech', label: 'Electronics / Tech' },
  { value: 'home', label: 'Home & Living' },
  { value: 'audio', label: 'Audio & Studio' },
  { value: 'desk', label: 'Workstation / Desk' },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export function AdminCategoriesSection({
  token,
  onSuccessNotice,
  onErrorNotice,
  onAuditChanged,
}: AdminCategoriesSectionProps) {
  const [categories, setCategories] = useState<AdminCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategoryDto | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [parentId, setParentId] = useState('');
  const [icon, setIcon] = useState<'tech' | 'home' | 'audio' | 'desk'>('tech');
  const [isActive, setIsActive] = useState(true);
  const [verified, setVerified] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const list = await fetchAdminCategories(token);
      setCategories(list);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const orderedCategories = useMemo(() => {
    const flattened = flattenCategoryTree(categories);
    const q = search.trim().toLowerCase();
    return flattened.filter(({ category }) => {
      if (statusFilter === 'active' && !category.isActive) return false;
      if (statusFilter === 'inactive' && category.isActive) return false;
      if (
        q &&
        !category.name.toLowerCase().includes(q) &&
        !category.slug.toLowerCase().includes(q) &&
        !(category.parentName ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [categories, search, statusFilter]);

  const parentOptions = useMemo(() => {
    const candidates = getValidParentCandidates(categories, editingCategory?.id ?? null);
    return [
      { value: '', label: 'None (Root Category)' },
      ...candidates.map(({ category, depth }) => ({
        value: category.id,
        label: `${depth > 0 ? `${'— '.repeat(depth)}` : ''}${category.name}`,
      })),
    ];
  }, [categories, editingCategory]);

  function openCreateModal() {
    setEditingCategory(null);
    setName('');
    setSlug('');
    setSubtitle('');
    setParentId('');
    setIcon('tech');
    setIsActive(true);
    setVerified(true);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(cat: AdminCategoryDto) {
    setEditingCategory(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setSubtitle(cat.subtitle ?? '');
    setParentId(cat.parentId ?? '');
    setIcon(cat.icon ?? 'tech');
    setIsActive(cat.isActive);
    setVerified(cat.verified);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setFormError('Category name must be at least 2 characters.');
      return;
    }

    if (trimmedSlug && !/^[a-z0-9-]+$/.test(trimmedSlug)) {
      setFormError('Slug may only contain lowercase letters, numbers, and hyphens.');
      return;
    }

    if (editingCategory && parentId === editingCategory.id) {
      setFormError('A category cannot be its own parent.');
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      const payload = {
        name: trimmedName,
        ...(trimmedSlug ? { slug: trimmedSlug } : {}),
        subtitle: subtitle.trim() || undefined,
        parentId: parentId || null,
        icon,
        isActive,
        verified,
      };

      if (editingCategory) {
        const updated = await updateAdminCategory(token, editingCategory.id, payload);
        onSuccessNotice(`Updated category "${updated.name}".`);
      } else {
        const created = await createAdminCategory(token, payload);
        onSuccessNotice(`Created category "${created.name}".`);
      }

      setFormOpen(false);
      await loadCategories();
      onAuditChanged?.();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(cat: AdminCategoryDto) {
    setTogglingId(cat.id);
    try {
      const updated = await updateAdminCategory(token, cat.id, {
        isActive: !cat.isActive,
      });
      onSuccessNotice(
        `Category "${updated.name}" is now ${updated.isActive ? 'active' : 'inactive'}.`
      );
      await loadCategories();
      onAuditChanged?.();
    } catch (err) {
      onErrorNotice(err instanceof Error ? err.message : 'Unable to update category status.');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAdminCategory(token, deleteTarget.id);
      onSuccessNotice(`Deleted category "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await loadCategories();
      onAuditChanged?.();
    } catch (err) {
      onErrorNotice(err instanceof Error ? err.message : 'Unable to delete category.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Card padding="lg">
        <div className="nc-admin-section-head">
          <div>
            <h2 className="nc-admin-section-title">
              Category Hierarchy ({categories.length})
            </h2>
            <p className="nc-admin-row-meta">
              Organize root categories and child subcategories while protecting product links.
            </p>
          </div>
          <div className="nc-admin-filters">
            <Input
              label="Search categories"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, slug, or parent"
            />
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              }
              options={STATUS_FILTER_OPTIONS}
            />
            <Button
              variant="primary"
              size="sm"
              onClick={openCreateModal}
            >
              <Plus size={14} aria-hidden="true" />
              <span>New Category</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="nc-admin-row-meta" role="status">
            Loading category hierarchy...
          </p>
        ) : loadError ? (
          <ErrorBanner onRetry={() => void loadCategories()} />
        ) : orderedCategories.length === 0 ? (
          <EmptyState
            title="No matching categories"
            description="Adjust your search or status filter, or create a new root or child category."
            actionLabel={search || statusFilter !== 'all' ? 'Reset Category Filters' : 'Create Category'}
            onReset={() => {
              if (search || statusFilter !== 'all') {
                setSearch('');
                setStatusFilter('all');
              } else {
                openCreateModal();
              }
            }}
          />
        ) : (
          <div className="nc-admin-list" role="list" aria-label="Category hierarchy list">
            {orderedCategories.map(({ category, depth }) => (
              <div
                key={category.id}
                role="listitem"
                className={`nc-admin-row ${depth > 0 ? 'nc-admin-category-child' : ''}`}
                style={depth > 0 ? { paddingLeft: `${Math.min(depth, 3) * 20}px` } : undefined}
              >
                <div className="nc-admin-row-main">
                  <div className="nc-admin-category-title-line">
                    <FolderTree size={14} aria-hidden="true" />
                    <span className="nc-admin-row-title">{category.name}</span>
                    <Badge variant={category.isActive ? 'success' : 'neutral'} dot>
                      {category.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge variant={category.parentId ? 'info' : 'neutral'}>
                      {category.parentName
                        ? `Child of ${category.parentName}`
                        : 'Root Category'}
                    </Badge>
                  </div>
                  <div className="nc-admin-row-meta">
                    Slug: <code>{category.slug}</code> &bull; Children:{' '}
                    {category.childCount ?? 0} &bull; Products: {category.productCount ?? 0}
                    {category.subtitle ? ` • ${category.subtitle}` : ''}
                  </div>
                </div>

                <div className="nc-admin-row-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(category)}
                  >
                    <Pencil size={13} aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={togglingId === category.id}
                    onClick={() => void handleToggleActive(category)}
                  >
                    {category.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTarget(category)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Create / Edit Category Modal */}
      <Modal
        open={formOpen}
        onClose={() => {
          if (!saving) setFormOpen(false);
        }}
        title={editingCategory ? `Edit Category — ${editingCategory.name}` : 'Create Category'}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="nc-admin-category-form"
              variant="primary"
              size="sm"
              loading={saving}
            >
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        }
      >
        <form
          id="nc-admin-category-form"
          className="nc-admin-category-form"
          onSubmit={(e) => void handleFormSubmit(e)}
        >
          {formError && (
            <p className="nc-admin-form-error" role="alert">
              {formError}
            </p>
          )}
          <Input
            label="Category Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Desk Lighting"
            required
          />
          <Input
            label="URL Slug (Optional)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="auto-generated-from-name"
          />
          <Select
            label="Parent Category"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            options={parentOptions}
          />
          <Input
            label="Subtitle (Optional)"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Short storefront description"
          />
          <Select
            label="Icon Theme"
            value={icon}
            onChange={(e) =>
              setIcon(e.target.value as 'tech' | 'home' | 'audio' | 'desk')
            }
            options={ICON_OPTIONS}
          />
          <div className="nc-admin-checkbox-row">
            <label className="nc-admin-checkbox-label">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active in storefront</span>
            </label>
            <label className="nc-admin-checkbox-label">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
              />
              <span>Verified collection</span>
            </label>
          </div>
        </form>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Delete Category: ${deleteTarget.name}` : 'Delete Category'}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              Confirm Delete
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
          {deleteTarget && ((deleteTarget.childCount ?? 0) > 0 || (deleteTarget.productCount ?? 0) > 0)
            ? `"${deleteTarget.name}" currently has ${deleteTarget.childCount ?? 0} child categories and ${deleteTarget.productCount ?? 0} linked products. Deletion will be blocked until those references are reassigned.`
            : `Are you sure you want to permanently delete "${deleteTarget?.name ?? ''}"?`}
        </p>
      </Modal>
    </>
  );
}
