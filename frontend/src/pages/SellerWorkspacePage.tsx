import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState, ErrorBanner, LoadingSkeletonGrid } from '../components/states/SystemStates';
import { Badge, Button, Card, Input, Select } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import {
  applyForSeller,
  createSellerProduct,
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

const CATEGORY_OPTIONS = [
  { value: 'audio-studio', label: 'Audio & Studio' },
  { value: 'electronics-tech', label: 'Electronics & Tech' },
  { value: 'home-living', label: 'Home & Living' },
  { value: 'workstation-gear', label: 'Workstation Gear' },
];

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

  // Create product form
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('audio-studio');
  const [prodPrice, setProdPrice] = useState('95');
  const [prodStock, setProdStock] = useState('10');
  const [prodTag, setProdTag] = useState('AUDIO');
  const [prodDesc, setProdDesc] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);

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

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setCreatingProduct(true);
    try {
      await createSellerProduct(authToken, {
        title: prodTitle.trim(),
        categorySlug: prodCategory,
        priceUsd: Number(prodPrice),
        stock: Number(prodStock),
        visualTag: prodTag.trim() || 'STUDIO',
        description: prodDesc.trim() || undefined,
        status: 'active',
      });
      setProdTitle('');
      setProdDesc('');
      pushToast({ variant: 'success', title: 'Product published to catalog' });
      await loadWorkspace();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not create product',
        message: err instanceof Error ? err.message : 'Validation failed',
      });
    } finally {
      setCreatingProduct(false);
    }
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
            Manage your verified maker application, catalog listings, stock, and assigned demo order lines.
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
                  Assigned Orders (Demo)
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {dashboard.metrics.assignedOrders}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  {formatPrice(dashboard.metrics.demoRevenueUsd)} unpaid demo
                </div>
              </Card>
            </div>
          )}

          <Card padding="lg">
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>Publish New Product</h2>
            <form
              onSubmit={(e) => void handleCreateProduct(e)}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
              }}
            >
              <Input
                label="Product Title"
                value={prodTitle}
                onChange={(e) => setProdTitle(e.target.value)}
                placeholder="e.g. Studio Desk Stand"
                required
              />
              <Select
                label="Category"
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                options={CATEGORY_OPTIONS}
              />
              <Input
                label="Price (USD)"
                type="number"
                min={1}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                required
              />
              <Input
                label="Initial Stock"
                type="number"
                min={0}
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                required
              />
              <Input
                label="Tag"
                value={prodTag}
                onChange={(e) => setProdTag(e.target.value)}
                required
              />
              <Input
                label="Description"
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Materials and specs"
              />
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <Button type="submit" variant="primary" loading={creatingProduct}>
                  Publish Product
                </Button>
              </div>
            </form>
          </Card>

          <Card padding="lg">
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>
              My Products ({products.length})
            </h2>
            {products.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--nc-text-secondary)' }}>
                No products published yet. Use the form above to add your first item.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {products.map((prod) => (
                  <div
                    key={prod._id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      paddingBottom: '12px',
                      borderBottom: '1px solid var(--nc-border)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{prod.title}</div>
                      <div style={{ fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                        {formatPrice(prod.priceUsd)} &bull; Stock: {prod.stock} &bull; {prod.categorySlug}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Badge variant={prod.status === 'active' ? 'success' : 'neutral'}>
                        {prod.status}
                      </Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleQuickStockAdjust(prod, -1)}
                      >
                        -1 Stock
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleQuickStockAdjust(prod, 1)}
                      >
                        +1 Stock
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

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
                      <Badge variant="info">{ord.paymentMode}</Badge>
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
                              onClick={() =>
                                void handleAdvanceOrderLine(ord.id, line.productId, 'Shipped')
                              }
                            >
                              Mark Shipped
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
