import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { SellerProductFormModal } from '../components/seller/SellerProductFormModal';
import { EmptyState, ErrorBanner, LoadingSkeletonGrid } from '../components/states/SystemStates';
import { Badge, Button, Card, FallbackImage, Input, Pagination, Select } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatPaymentStatus } from '../data/mockStorefront';
import { resolveMediaUrl } from '../services/apiContract';
import {
  applyForSeller,
  fetchMySellerApplication,
  fetchSellerDashboard,
  fetchSellerOrders,
  fetchSellerProducts,
  updateSellerOrderLineStatus,
  updateSellerProduct,
  type SellerDashboardDto,
  type SellerOrderDto,
  type SellerProductDto,
  type SellerProfileDto,
} from '../services/sellerAdminApi';
import './SellerWorkspacePage.css';

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
];

const PRODUCTS_PER_PAGE = 6;

export function SellerWorkspacePage() {
  const navigate = useNavigate();
  const { authToken, pushToast, formatPrice } = useMarketplace();

  const [loading, setLoading] = useState(Boolean(authToken));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [application, setApplication] = useState<SellerProfileDto | null>(null);
  const [dashboard, setDashboard] = useState<SellerDashboardDto | null>(null);
  const [products, setProducts] = useState<SellerProductDto[]>([]);
  const [orders, setOrders] = useState<SellerOrderDto[]>([]);

  // Application form
  const [storeName, setStoreName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  // Product management & modal state
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'archived'>('all');
  const [productPage, setProductPage] = useState(1);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productModalMode, setProductModalMode] = useState<'create' | 'edit'>('create');
  const [editingProduct, setEditingProduct] = useState<SellerProductDto | null>(null);
  const [updatingOrderLineKey, setUpdatingOrderLineKey] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!authToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const app = await fetchMySellerApplication(authToken);
      setApplication(app);
      if (app?.status === 'approved') {
        const [dashRes, prodsRes, ordersRes] = await Promise.all([
          fetchSellerDashboard(authToken),
          fetchSellerProducts(authToken),
          fetchSellerOrders(authToken),
        ]);
        setDashboard(dashRes);
        setProducts(prodsRes);
        setOrders(ordersRes);
      } else {
        setDashboard(null);
        setProducts([]);
        setOrders([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load seller workspace');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleApplySubmit(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setSubmittingApp(true);
    try {
      const created = await applyForSeller(authToken, {
        storeName: storeName.trim(),
        specialty: specialty.trim(),
        location: location.trim(),
        description: description.trim() || undefined,
      });
      setApplication(created);
      pushToast({
        variant: 'success',
        title: 'Seller application submitted',
        message: 'Awaiting administrator approval before publishing products.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Application failed',
        message: err instanceof Error ? err.message : 'Could not submit application',
      });
    } finally {
      setSubmittingApp(false);
    }
  }

  const filteredProducts = useMemo(
    () =>
      statusFilter === 'all'
        ? products
        : products.filter((prod) => prod.status === statusFilter),
    [products, statusFilter]
  );

  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE));
  const safeProductPage = Math.min(productPage, totalProductPages);
  const paginatedProducts = useMemo(() => {
    const start = (safeProductPage - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, safeProductPage]);

  function openCreateModal() {
    setProductModalMode('create');
    setEditingProduct(null);
    setProductModalOpen(true);
  }

  function openEditModal(prod: SellerProductDto) {
    setProductModalMode('edit');
    setEditingProduct(prod);
    setProductModalOpen(true);
  }

  async function handleProductSaved(_saved: SellerProductDto, mode: 'create' | 'edit') {
    setProductModalOpen(false);
    setEditingProduct(null);
    pushToast({
      variant: 'success',
      title: mode === 'create' ? 'Product created' : 'Product updated',
      message:
        mode === 'create'
          ? 'Your listing has been saved to the seller catalog.'
          : 'Your product changes have been saved.',
    });
    await loadWorkspace();
  }

  async function handleQuickStockAdjust(product: SellerProductDto, delta: number) {
    if (!authToken) return;
    const nextStock = Math.max(0, product.stock + delta);
    try {
      await updateSellerProduct(authToken, product._id, { stock: nextStock });
      await loadWorkspace();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Stock update failed',
        message: err instanceof Error ? err.message : 'Could not update stock',
      });
    }
  }

  async function handleAdvanceOrderLine(
    orderId: string,
    productId: string,
    nextStatus: 'Confirmed' | 'Shipped' | 'Delivered'
  ) {
    if (!authToken) return;
    const key = `${orderId}:${productId}`;
    if (updatingOrderLineKey === key) return;
    setUpdatingOrderLineKey(key);
    try {
      await updateSellerOrderLineStatus(tokenOrEmpty(authToken), orderId, productId, nextStatus);
      pushToast({ variant: 'success', title: `Order line marked ${nextStatus}` });
      await loadWorkspace();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Status update failed',
        message: err instanceof Error ? err.message : 'Could not update order line',
      });
    } finally {
      setUpdatingOrderLineKey(null);
    }
  }

  return (
    <StorefrontShell
      onSearchSubmit={(q) => navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')}
      onSelectCategory={(cat) =>
        navigate(cat === 'all' ? '/catalog' : `/catalog?category=${cat}`)
      }
      showCategoryNav={false}
    >
      <nav className="nc-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>Seller Workspace</span>
      </nav>

      <header className="nc-orders-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">Seller Workspace</h1>
          <p className="nc-catalog-count">
            Manage your verified maker application, catalog listings, stock, and assigned customer order lines.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/catalog')}>
          View Storefront
        </Button>
      </header>

      {!authToken ? (
        <EmptyState
          title="Sign in to access Seller Workspace"
          description="Use the Sign In button in the header to sign in or create an account before applying as a verified seller."
          actionLabel="Back to Home"
          onReset={() => navigate('/')}
        />
      ) : loading ? (
        <LoadingSkeletonGrid />
      ) : errorMsg ? (
        <ErrorBanner onRetry={() => void loadWorkspace()} />
      ) : !application || application.status !== 'approved' ? (
        <Card padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '560px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '20px' }}>Seller Application</h2>
              {application?.status === 'pending' && (
                <Badge variant="warning">Pending Admin Approval</Badge>
              )}
              {application?.status === 'rejected' && (
                <Badge variant="error">Rejected</Badge>
              )}
            </div>

            {application?.status === 'pending' ? (
              <p style={{ margin: 0, color: 'var(--nc-text-secondary)' }}>
                Your application for <strong>{application.storeName}</strong> ({application.specialty},{' '}
                {application.location}) is currently under administrator review. Publishing is locked until approved.
              </p>
            ) : (
              <>
                {application?.status === 'rejected' && (
                  <p style={{ margin: 0, color: 'var(--nc-error)', fontSize: '14px' }}>
                    Previous application was rejected: {application.rejectionReason ?? 'Needs revision'}. You may submit an updated application below.
                  </p>
                )}
                <form
                  onSubmit={(e) => void handleApplySubmit(e)}
                  style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                >
                  <Input
                    label="Studio / Store Name"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Nordic Acoustic Lab"
                    required
                  />
                  <Input
                    label="Specialty"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="e.g. Studio Headphones & Desk Audio"
                    required
                  />
                  <Input
                    label="Origin / Location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Berlin, DE"
                    required
                  />
                  <Input
                    label="Short Studio Bio (optional)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your materials and craft"
                  />
                  <div>
                    <Button type="submit" variant="primary" loading={submittingApp}>
                      Submit Seller Application
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {dashboard && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '16px',
              }}
            >
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>Store</div>
                <div style={{ fontSize: '18px', fontWeight: 700, marginTop: '4px' }}>
                  {dashboard.sellerProfile.storeName}
                </div>
                <Badge variant="success">Approved Seller</Badge>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  My Products
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {dashboard.metrics.totalProducts}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  {dashboard.metrics.activeProducts} active
                </div>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Total Stock Units
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {dashboard.metrics.totalStockUnits}
                </div>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Assigned Orders
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {dashboard.metrics.assignedOrders}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  {formatPrice(dashboard.metrics.demoRevenueUsd)} pending order value
                </div>
              </Card>
            </div>
          )}

          <Card padding="lg">
            <div className="nc-seller-section-head">
              <div>
                <h2 className="nc-seller-section-title">
                  My Products ({filteredProducts.length})
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                  Manage pricing, stock, product details, and media for your store listings.
                </p>
              </div>
              <div className="nc-seller-toolbar">
                <Select
                  label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'all' | 'active' | 'draft' | 'archived');
                    setProductPage(1);
                  }}
                  options={STATUS_FILTER_OPTIONS}
                />
                <Button type="button" variant="primary" onClick={openCreateModal}>
                  Add Product
                </Button>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <EmptyState
                title={
                  products.length === 0
                    ? 'No products published yet'
                    : 'No products match this status filter'
                }
                description={
                  products.length === 0
                    ? 'Add your first product with photos, pricing, and inventory to start selling.'
                    : 'Switch the status filter or add a new product listing.'
                }
                actionLabel={products.length === 0 ? 'Add Product' : 'Show All Products'}
                onReset={() => {
                  if (products.length === 0) {
                    openCreateModal();
                  } else {
                    setStatusFilter('all');
                  }
                }}
              />
            ) : (
              <>
                <div className="nc-seller-product-list">
                  {paginatedProducts.map((prod) => (
                    <div key={prod._id} className="nc-seller-product-row">
                      <div className="nc-seller-product-identity">
                        <div className="nc-seller-product-thumb">
                          <FallbackImage
                            src={resolveMediaUrl(prod.imageUrl)}
                            alt={prod.title}
                            fallbackKind={prod.visualKind ?? 'lamp'}
                            compact
                          />
                        </div>
                        <div className="nc-seller-product-info">
                          <div className="nc-seller-product-title">{prod.title}</div>
                          <div className="nc-seller-product-meta">
                            {formatPrice(prod.priceUsd)} &bull; Stock: {prod.stock} &bull;{' '}
                            {prod.categorySlug}
                          </div>
                        </div>
                      </div>
                      <div className="nc-seller-product-actions">
                        <Badge
                          variant={
                            prod.status === 'active'
                              ? 'success'
                              : prod.status === 'archived'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {prod.status}
                        </Badge>
                        {prod.status === 'active' && (
                          <Link
                            to={`/products/${prod.slug}`}
                            style={{
                              fontSize: '13px',
                              fontWeight: 600,
                              color: 'var(--nc-brand-primary)',
                            }}
                          >
                            View
                          </Link>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditModal(prod)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleQuickStockAdjust(prod, -1)}
                          aria-label={`Decrease stock for ${prod.title}`}
                        >
                          -1
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleQuickStockAdjust(prod, 1)}
                          aria-label={`Increase stock for ${prod.title}`}
                        >
                          +1
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {totalProductPages > 1 && (
                  <div style={{ marginTop: '16px' }}>
                    <Pagination
                      currentPage={safeProductPage}
                      totalPages={totalProductPages}
                      onPageChange={setProductPage}
                    />
                  </div>
                )}
              </>
            )}
          </Card>

          <SellerProductFormModal
            open={productModalOpen}
            mode={productModalMode}
            token={tokenOrEmpty(authToken)}
            product={editingProduct}
            onClose={() => {
              setProductModalOpen(false);
              setEditingProduct(null);
            }}
            onSaved={(saved, mode) => void handleProductSaved(saved, mode)}
          />

          <Card padding="lg">
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>
              Assigned Order Lines ({orders.length})
            </h2>
            {orders.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--nc-text-secondary)' }}>
                No assigned customer order lines yet.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    style={{
                      paddingBottom: '12px',
                      borderBottom: '1px solid var(--nc-border)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <strong>{ord.orderNumber}</strong> &bull;{' '}
                        <span style={{ fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                          {ord.shippingDestination.city}, {ord.shippingDestination.country}
                        </span>
                      </div>
                      <Badge variant="info">{formatPaymentStatus(ord.paymentMode)}</Badge>
                    </div>
                    {ord.items.map((line) => (
                      <div
                        key={line.productId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: '8px',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ fontSize: '14px' }}>
                          {line.title} &times; {line.quantity} ({formatPrice(line.unitPriceUsd)})
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Badge variant="success">{line.lineStatus}</Badge>
                          {line.lineStatus === 'Placed' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              disabled={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              onClick={() =>
                                void handleAdvanceOrderLine(ord.id, line.productId, 'Confirmed')
                              }
                            >
                              Confirm
                            </Button>
                          )}
                          {line.lineStatus === 'Confirmed' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              disabled={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              onClick={() =>
                                void handleAdvanceOrderLine(ord.id, line.productId, 'Shipped')
                              }
                            >
                              Mark Shipped
                            </Button>
                          )}
                          {line.lineStatus === 'Shipped' && (
                            <Button
                              size="sm"
                              variant="primary"
                              loading={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              disabled={updatingOrderLineKey === `${ord.id}:${line.productId}`}
                              onClick={() =>
                                void handleAdvanceOrderLine(ord.id, line.productId, 'Delivered')
                              }
                            >
                              Mark Delivered
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </StorefrontShell>
  );
}

function tokenOrEmpty(token: string | null): string {
  return token ?? '';
}
