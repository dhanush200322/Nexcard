import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { isLiveCatalogEnabled, resolveMediaUrl } from '../../services/apiContract';
import { fetchCategories } from '../../services/catalogApi';
import { flattenCategoryTree } from '../../utils/categoryHierarchy';
import {
  ALLOWED_PRODUCT_IMAGE_TYPES,
  MAX_PRODUCT_IMAGE_BYTES,
  createSellerProduct,
  updateSellerProduct,
  uploadSellerProductImage,
  type SellerProductDto,
  type SellerProductVisualKind,
} from '../../services/sellerAdminApi';
import { Button, FallbackImage, Input, Modal, Select } from '../ui';

const CATEGORY_OPTIONS = [
  { value: 'audio-studio', label: 'Audio & Studio' },
  { value: 'electronics-tech', label: 'Electronics & Tech' },
  { value: 'home-living', label: 'Home & Living' },
  { value: 'workstation-gear', label: 'Workstation Gear' },
];

const VISUAL_KIND_OPTIONS = [
  { value: 'headphones', label: 'Audio / Headphones' },
  { value: 'lamp', label: 'Lighting / Hardware' },
  { value: 'pourover', label: 'Home / Ceramics' },
  { value: 'deskpad', label: 'Workstation / Mats' },
  { value: 'spotlight', label: 'Studio Spotlight' },
];

interface SellerProductFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  token: string;
  product?: SellerProductDto | null;
  onClose: () => void;
  onSaved: (saved: SellerProductDto, mode: 'create' | 'edit') => void;
}

interface FormErrors {
  title?: string;
  priceUsd?: string;
  stock?: string;
  visualTag?: string;
  description?: string;
  media?: string;
  submit?: string;
}

export function SellerProductFormModal({
  open,
  mode,
  token,
  product,
  onClose,
  onSaved,
}: SellerProductFormModalProps) {
  const formId = useId();
  const primaryInputId = `${formId}-primary-img`;
  const galleryInputId = `${formId}-gallery-img`;
  const descInputId = `${formId}-desc`;

  const [title, setTitle] = useState('');
  const [categorySlug, setCategorySlug] = useState('audio-studio');
  const [priceUsd, setPriceUsd] = useState('95');
  const [stock, setStock] = useState('10');
  const [visualKind, setVisualKind] = useState<SellerProductVisualKind>('lamp');
  const [visualTag, setVisualTag] = useState('STUDIO');
  const [description, setDescription] = useState('');
  const [variantsText, setVariantsText] = useState('');
  const [shippingNote, setShippingNote] = useState('');
  const [status, setStatus] = useState<'active' | 'draft' | 'archived'>('active');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);

  const [uploadingPrimary, setUploadingPrimary] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [confirmRemovePrimary, setConfirmRemovePrimary] = useState(false);
  const [confirmRemoveGalleryIdx, setConfirmRemoveGalleryIdx] = useState<number | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [categoryOptions, setCategoryOptions] = useState(CATEGORY_OPTIONS);

  useEffect(() => {
    if (!open || !isLiveCatalogEnabled()) return;
    const controller = new AbortController();
    fetchCategories(controller.signal)
      .then((cats) => {
        if (cats.length === 0) return;
        setCategoryOptions(
          flattenCategoryTree(cats).map(({ category, depth }) => ({
            value: category.slug,
            label: `${depth > 0 ? `${'— '.repeat(depth)}` : ''}${category.name}`,
          }))
        );
      })
      .catch(() => {});
    return () => controller.abort();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && product) {
      setTitle(product.title);
      setCategorySlug(product.categorySlug || 'audio-studio');
      setPriceUsd(String(product.priceUsd));
      setStock(String(product.stock));
      setVisualKind(product.visualKind ?? 'lamp');
      setVisualTag(product.visualTag || 'STUDIO');
      setDescription(product.description ?? '');
      setVariantsText((product.variants ?? []).join(', '));
      setShippingNote(product.shippingNote ?? '');
      setStatus(product.status);
      setImageUrl(product.imageUrl);
      setGalleryUrls(product.galleryUrls ?? []);
    } else {
      setTitle('');
      setCategorySlug('audio-studio');
      setPriceUsd('95');
      setStock('10');
      setVisualKind('lamp');
      setVisualTag('STUDIO');
      setDescription('');
      setVariantsText('');
      setShippingNote('');
      setStatus('active');
      setImageUrl(undefined);
      setGalleryUrls([]);
    }
    setConfirmRemovePrimary(false);
    setConfirmRemoveGalleryIdx(null);
    setConfirmArchive(false);
    setErrors({});
  }, [open, mode, product]);

  function validateFileBeforeUpload(file: File): string | null {
    if (
      !ALLOWED_PRODUCT_IMAGE_TYPES.includes(
        file.type as (typeof ALLOWED_PRODUCT_IMAGE_TYPES)[number]
      )
    ) {
      return 'Unsupported file type. Use JPEG, PNG, or WebP images only.';
    }
    if (file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES) {
      return 'Image size must be under 2 MB.';
    }
    return null;
  }

  async function handlePrimaryImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const clientError = validateFileBeforeUpload(file);
    if (clientError) {
      setErrors((prev) => ({ ...prev, media: clientError }));
      return;
    }

    setErrors((prev) => ({ ...prev, media: undefined }));
    setUploadingPrimary(true);
    try {
      const uploaded = await uploadSellerProductImage(token, file);
      setImageUrl(uploaded.imageUrl);
      setConfirmRemovePrimary(false);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        media: err instanceof Error ? err.message : 'Could not upload image.',
      }));
    } finally {
      setUploadingPrimary(false);
    }
  }

  async function handleGalleryImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (galleryUrls.length >= 4) {
      setErrors((prev) => ({ ...prev, media: 'You can attach up to 4 gallery images.' }));
      return;
    }

    const clientError = validateFileBeforeUpload(file);
    if (clientError) {
      setErrors((prev) => ({ ...prev, media: clientError }));
      return;
    }

    setErrors((prev) => ({ ...prev, media: undefined }));
    setUploadingGallery(true);
    try {
      const uploaded = await uploadSellerProductImage(token, file);
      setGalleryUrls((prev) => [...prev, uploaded.imageUrl]);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        media: err instanceof Error ? err.message : 'Could not upload gallery image.',
      }));
    } finally {
      setUploadingGallery(false);
    }
  }

  function validateForm(): FormErrors {
    const nextErrors: FormErrors = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      nextErrors.title = 'Product title must be between 3 and 120 characters.';
    }

    const parsedPrice = Number(priceUsd);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > 100000) {
      nextErrors.priceUsd = 'Price must be between $1 and $100,000.';
    }

    const parsedStock = Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0 || parsedStock > 10000) {
      nextErrors.stock = 'Stock must be a whole number between 0 and 10,000.';
    }

    const trimmedTag = visualTag.trim();
    if (trimmedTag.length < 2 || trimmedTag.length > 24) {
      nextErrors.visualTag = 'Tag must be between 2 and 24 characters.';
    }

    if (description.trim().length > 1200) {
      nextErrors.description = 'Description must be at most 1,200 characters.';
    }

    return nextErrors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (
      mode === 'edit' &&
      product &&
      product.status !== 'archived' &&
      status === 'archived' &&
      !confirmArchive
    ) {
      setConfirmArchive(true);
      return;
    }

    setErrors({});
    setSaving(true);
    const variants = variantsText
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 10);

    try {
      let saved: SellerProductDto;
      if (mode === 'create') {
        saved = await createSellerProduct(token, {
          title: title.trim(),
          categorySlug,
          priceUsd: Number(priceUsd),
          stock: Number(stock),
          visualKind,
          visualTag: visualTag.trim(),
          description: description.trim() || undefined,
          variants,
          shippingNote: shippingNote.trim() || undefined,
          ...(imageUrl ? { imageUrl } : {}),
          galleryUrls,
          status: status === 'draft' ? 'draft' : 'active',
        });
      } else if (product) {
        saved = await updateSellerProduct(token, product._id, {
          title: title.trim(),
          categorySlug,
          priceUsd: Number(priceUsd),
          stock: Number(stock),
          visualKind,
          visualTag: visualTag.trim(),
          description: description.trim(),
          variants,
          shippingNote: shippingNote.trim(),
          imageUrl: imageUrl ?? '',
          galleryUrls,
          status,
        });
      } else {
        return;
      }

      onSaved(saved, mode);
    } catch (err) {
      setErrors({
        submit: err instanceof Error ? err.message : 'Could not save product changes.',
      });
    } finally {
      setSaving(false);
    }
  }

  const statusOptions =
    mode === 'edit'
      ? [
          { value: 'active', label: 'Active (Visible in catalog)' },
          { value: 'draft', label: 'Draft (Hidden from catalog)' },
          { value: 'archived', label: 'Archived' },
        ]
      : [
          { value: 'active', label: 'Active (Publish immediately)' },
          { value: 'draft', label: 'Draft (Save without publishing)' },
        ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'create' ? 'Add New Product' : `Edit Product: ${product?.title ?? ''}`}
      footer={
        <div className="nc-seller-modal-footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={`${formId}-form`}
            variant="primary"
            loading={saving}
            disabled={uploadingPrimary || uploadingGallery}
          >
            {confirmArchive
              ? 'Confirm Archive & Save'
              : mode === 'create'
                ? 'Publish Product'
                : 'Save Changes'}
          </Button>
        </div>
      }
    >
      <form id={`${formId}-form`} className="nc-seller-form" onSubmit={(e) => void handleSubmit(e)}>
        {errors.submit && (
          <p className="nc-seller-field-error" role="alert">
            {errors.submit}
          </p>
        )}

        <div className="nc-seller-form-grid">
          <Input
            label="Product Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Studio Desk Stand"
            error={errors.title}
            required
          />
          <Select
            label="Category"
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            options={categoryOptions}
          />
          <Input
            label="Price (USD)"
            type="number"
            min={1}
            step="0.01"
            value={priceUsd}
            onChange={(e) => setPriceUsd(e.target.value)}
            error={errors.priceUsd}
            required
          />
          <Input
            label="Stock Quantity"
            type="number"
            min={0}
            step={1}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            error={errors.stock}
            required
          />
          <Select
            label="Listing Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'active' | 'draft' | 'archived');
              setConfirmArchive(false);
            }}
            options={statusOptions}
          />
          <Select
            label="Fallback Visual Style"
            value={visualKind}
            onChange={(e) => setVisualKind(e.target.value as SellerProductVisualKind)}
            options={VISUAL_KIND_OPTIONS}
          />
          <Input
            label="Catalog Tag"
            value={visualTag}
            onChange={(e) => setVisualTag(e.target.value)}
            placeholder="AUDIO"
            error={errors.visualTag}
            required
          />
          <Input
            label="Variants (comma-separated)"
            value={variantsText}
            onChange={(e) => setVariantsText(e.target.value)}
            placeholder="Matte Black, Warm Oak"
          />
        </div>

        <Input
          label="Shipping Note"
          value={shippingNote}
          onChange={(e) => setShippingNote(e.target.value)}
          placeholder="e.g. Ships within 2 business days"
        />

        <div className="nc-seller-field">
          <label htmlFor={descInputId} className="nc-seller-label">
            Description
          </label>
          <textarea
            id={descInputId}
            className="nc-seller-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Materials, dimensions, and key highlights"
            maxLength={1200}
          />
          {errors.description && (
            <p className="nc-seller-field-error" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        <div className="nc-seller-media-box">
          <div className="nc-seller-label">Product Images (JPEG, PNG, or WebP, max 2 MB)</div>

          {errors.media && (
            <p className="nc-seller-field-error" role="alert">
              {errors.media}
            </p>
          )}

          <div className="nc-seller-media-primary">
            <div className="nc-seller-media-preview">
              <FallbackImage
                src={resolveMediaUrl(imageUrl)}
                alt={title.trim() || 'Product image preview'}
                fallbackKind={visualKind}
                compact
              />
            </div>

            <div className="nc-seller-media-controls">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <input
                  id={primaryInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="nc-seller-file-input"
                  onChange={(e) => void handlePrimaryImageChange(e)}
                  disabled={uploadingPrimary}
                />
                <label htmlFor={primaryInputId} className="nc-seller-file-trigger">
                  <ImagePlus size={15} />
                  {uploadingPrimary
                    ? 'Uploading...'
                    : imageUrl
                      ? 'Replace Primary Image'
                      : 'Upload Primary Image'}
                </label>

                {imageUrl && !confirmRemovePrimary && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmRemovePrimary(true)}
                  >
                    <Trash2 size={14} /> Remove Image
                  </Button>
                )}
              </div>

              {confirmRemovePrimary && (
                <div className="nc-seller-confirm-box" role="alert">
                  <span>Remove primary image from this product?</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setImageUrl(undefined);
                      setConfirmRemovePrimary(false);
                    }}
                  >
                    Confirm Remove
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmRemovePrimary(false)}
                  >
                    Keep
                  </Button>
                </div>
              )}

              <span style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                {imageUrl
                  ? 'Primary image attached. Save changes to persist.'
                  : 'No custom image uploaded yet; catalog card uses fallback artwork.'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--nc-text-secondary)' }}>
                Additional Gallery Images ({galleryUrls.length}/4)
              </span>
              {galleryUrls.length < 4 && (
                <>
                  <input
                    id={galleryInputId}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="nc-seller-file-input"
                    onChange={(e) => void handleGalleryImageChange(e)}
                    disabled={uploadingGallery}
                  />
                  <label htmlFor={galleryInputId} className="nc-seller-file-trigger">
                    <ImagePlus size={14} />
                    {uploadingGallery ? 'Uploading...' : 'Add Gallery Image'}
                  </label>
                </>
              )}
            </div>

            {galleryUrls.length > 0 && (
              <div className="nc-seller-gallery-grid">
                {galleryUrls.map((gUrl, idx) => (
                  <div key={`${gUrl}-${idx}`} className="nc-seller-gallery-item">
                    <div className="nc-seller-gallery-thumb">
                      <FallbackImage
                        src={resolveMediaUrl(gUrl)}
                        alt={`Gallery image ${idx + 1}`}
                        fallbackKind={visualKind}
                        compact
                      />
                    </div>
                    {confirmRemoveGalleryIdx === idx ? (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setGalleryUrls((prev) => prev.filter((_, i) => i !== idx));
                            setConfirmRemoveGalleryIdx(null);
                          }}
                        >
                          Remove
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmRemoveGalleryIdx(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove gallery image ${idx + 1}`}
                        onClick={() => setConfirmRemoveGalleryIdx(idx)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {confirmArchive && (
          <div className="nc-seller-confirm-box" role="alert">
            <span>
              Archiving hides this listing from the public storefront. Click{' '}
              <strong>Confirm Archive &amp; Save</strong> below to continue.
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
}
