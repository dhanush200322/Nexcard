import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminCategoriesSection } from '../components/admin/AdminCategoriesSection';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeletonGrid,
} from '../components/states/SystemStates';
import { Badge, Button, Card, Input, Modal, Pagination, Select } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatPaymentStatus } from '../data/mockStorefront';
import {
  fetchAdminOrderById,
  fetchAdminOrders,
  fetchAdminOverview,
  fetchAdminProducts,
  fetchAdminReviews,
  fetchAdminUsers,
  fetchAuditLogs,
  fetchSellerApplications,
  moderateAdminProductStatus,
  moderateAdminReviewStatus,
  reviewSellerApplication,
  updateAdminUserStatus,
  type AdminApplicationDto,
  type AdminOrderDto,
  type AdminOverviewDto,
  type AdminReviewDto,
  type AdminUserDto,
  type AuditLogDto,
  type SellerProductDto,
} from '../services/sellerAdminApi';
import './AdminWorkspacePage.css';

const USER_ROLE_OPTIONS = [
  { value: 'all', label: 'All roles' },
  { value: 'customer', label: 'Customer' },
  { value: 'seller_pending', label: 'Pending Seller' },
  { value: 'seller_approved', label: 'Approved Seller' },
  { value: 'admin', label: 'Admin' },
];

const USER_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'disabled', label: 'Disabled' },
];

const ORDER_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'Placed', label: 'Placed' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Delivered', label: 'Delivered' },
];

const REVIEW_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'hidden', label: 'Hidden' },
];

const REVIEW_RATING_OPTIONS = [
  { value: 'all', label: 'All ratings' },
  { value: '5', label: '5 stars' },
  { value: '4', label: '4 stars' },
  { value: '3', label: '3 stars' },
  { value: '2', label: '2 stars' },
  { value: '1', label: '1 star' },
];

export function AdminWorkspacePage() {
  const navigate = useNavigate();
  const { authToken, session, pushToast, formatPrice } = useMarketplace();

  const [loading, setLoading] = useState(Boolean(authToken && session.role === 'admin'));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewDto | null>(null);
  const [applications, setApplications] = useState<AdminApplicationDto[]>([]);
  const [products, setProducts] = useState<SellerProductDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [rejectTarget, setRejectTarget] = useState<AdminApplicationDto | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // User management state
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [usersTotal, setUsersTotal] = useState(0);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [confirmUserTarget, setConfirmUserTarget] = useState<AdminUserDto | null>(null);
  const [updatingUserStatus, setUpdatingUserStatus] = useState(false);

  // Order oversight state
  const [adminOrders, setAdminOrders] = useState<AdminOrderDto[]>([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderDetailOpen, setOrderDetailOpen] = useState(false);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState<string | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<AdminOrderDto | null>(null);

  // Review moderation state
  const [adminReviews, setAdminReviews] = useState<AdminReviewDto[]>([]);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsTotalPages, setReviewsTotalPages] = useState(1);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [reviewStatusFilter, setReviewStatusFilter] = useState('all');
  const [reviewRatingFilter, setReviewRatingFilter] = useState('all');
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewModerationTarget, setReviewModerationTarget] = useState<{
    review: AdminReviewDto;
    nextStatus: 'published' | 'hidden';
  } | null>(null);
  const [reviewModerationReason, setReviewModerationReason] = useState('');
  const [moderatingReview, setModeratingReview] = useState(false);

  const [categoryNotice, setCategoryNotice] = useState<string | null>(null);
  const [categoryActionError, setCategoryActionError] = useState<string | null>(null);

  const isAdmin = Boolean(authToken && session.role === 'admin');

  const loadAdminData = useCallback(async (options?: { silent?: boolean }) => {
    if (!authToken || session.role !== 'admin') {
      setLoading(false);
      return;
    }
    if (!options?.silent) {
      setLoading(true);
      setErrorMsg(null);
    }
    try {
      const [ov, apps, prods, logs] = await Promise.all([
        fetchAdminOverview(authToken),
        fetchSellerApplications(authToken, 'all'),
        fetchAdminProducts(authToken),
        fetchAuditLogs(authToken),
      ]);
      setOverview(ov);
      setApplications(apps);
      setProducts(prods);
      setAuditLogs(logs);
    } catch (err) {
      if (!options?.silent) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin console');
      }
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  }, [authToken, session.role]);

  const loadUsers = useCallback(async () => {
    if (!authToken || session.role !== 'admin') return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await fetchAdminUsers(authToken, {
        page: usersPage,
        limit: 6,
        role: userRoleFilter,
        status: userStatusFilter,
        q: userSearch,
      });
      setUsers(res.items);
      setUsersTotalPages(res.pagination.totalPages);
      setUsersTotal(res.pagination.total);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setUsersLoading(false);
    }
  }, [authToken, session.role, usersPage, userRoleFilter, userStatusFilter, userSearch]);

  const loadAdminOrders = useCallback(async () => {
    if (!authToken || session.role !== 'admin') return;
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await fetchAdminOrders(authToken, {
        page: ordersPage,
        limit: 6,
        status: orderStatusFilter,
      });
      setAdminOrders(res.items);
      setOrdersTotalPages(res.pagination.totalPages);
      setOrdersTotal(res.pagination.total);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setOrdersLoading(false);
    }
  }, [authToken, session.role, ordersPage, orderStatusFilter]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    void loadAdminOrders();
  }, [loadAdminOrders]);

  const loadAdminReviews = useCallback(async () => {
    if (!authToken || session.role !== 'admin') return;
    setReviewsLoading(true);
    setReviewsError(null);
    try {
      const res = await fetchAdminReviews(authToken, {
        page: reviewsPage,
        limit: 6,
        status: reviewStatusFilter,
        rating: reviewRatingFilter,
      });
      setAdminReviews(res.items);
      setReviewsTotalPages(res.pagination.totalPages);
      setReviewsTotal(res.pagination.total);
    } catch (err) {
      setReviewsError(err instanceof Error ? err.message : 'Failed to load reviews');
    } finally {
      setReviewsLoading(false);
    }
  }, [authToken, session.role, reviewsPage, reviewStatusFilter, reviewRatingFilter]);

  useEffect(() => {
    void loadAdminReviews();
  }, [loadAdminReviews]);

  async function handleConfirmReviewModeration() {
    if (!authToken || !reviewModerationTarget) return;
    const { review, nextStatus } = reviewModerationTarget;
    setModeratingReview(true);
    try {
      await moderateAdminReviewStatus(
        authToken,
        review.id,
        nextStatus,
        reviewModerationReason
      );
      pushToast({
        variant: 'success',
        title: nextStatus === 'hidden' ? 'Review hidden' : 'Review published',
        message: `${review.product.title} • "${review.title}"`,
      });
      setReviewModerationTarget(null);
      setReviewModerationReason('');
      await Promise.all([loadAdminReviews(), loadAdminData({ silent: true })]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Review moderation failed',
        message: err instanceof Error ? err.message : 'Could not update review status',
      });
    } finally {
      setModeratingReview(false);
    }
  }

  async function handleReviewApplication(
    id: string,
    status: 'approved' | 'rejected',
    reason?: string
  ) {
    if (!authToken) return;
    try {
      await reviewSellerApplication(
        authToken,
        id,
        status,
        status === 'rejected'
          ? reason?.trim() || 'Did not meet moderation criteria'
          : undefined
      );
      pushToast({ variant: 'success', title: `Seller application ${status}` });
      setRejectTarget(null);
      setRejectionReason('');
      await Promise.all([loadAdminData(), loadUsers()]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Moderation failed',
        message: err instanceof Error ? err.message : 'Could not update application',
      });
    }
  }

  async function handleModerateProduct(
    id: string,
    status: 'active' | 'draft' | 'archived'
  ) {
    if (!authToken) return;
    try {
      await moderateAdminProductStatus(authToken, id, status);
      pushToast({ variant: 'success', title: `Product marked ${status}` });
      await loadAdminData();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Product moderation failed',
        message: err instanceof Error ? err.message : 'Could not update product status',
      });
    }
  }

  async function handleConfirmUserStatusToggle() {
    if (!authToken || !confirmUserTarget) return;
    const nextActive = !confirmUserTarget.isActive;
    setUpdatingUserStatus(true);
    try {
      await updateAdminUserStatus(authToken, confirmUserTarget.id, nextActive);
      pushToast({
        variant: 'success',
        title: nextActive ? 'Account re-enabled' : 'Account disabled',
        message: `${confirmUserTarget.name} (${confirmUserTarget.email})`,
      });
      setConfirmUserTarget(null);
      await Promise.all([loadUsers(), loadAdminData()]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'User status update failed',
        message: err instanceof Error ? err.message : 'Could not update account status',
      });
    } finally {
      setUpdatingUserStatus(false);
    }
  }

  async function handleOpenOrderDetail(orderId: string) {
    if (!authToken) return;
    setOrderDetailOpen(true);
    setOrderDetailLoading(true);
    setOrderDetailError(null);
    setSelectedOrderDetail(null);
    try {
      const detail = await fetchAdminOrderById(authToken, orderId);
      setSelectedOrderDetail(detail);
    } catch (err) {
      setOrderDetailError(
        err instanceof Error ? err.message : 'Could not load order details'
      );
    } finally {
      setOrderDetailLoading(false);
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
        <span>Admin Moderation</span>
      </nav>

      <header className="nc-orders-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">Admin Moderation Console</h1>
          <p className="nc-catalog-count">
            Manage user accounts, review seller applications, oversee orders, moderate products, and inspect audit logs.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/')}>
          Back to Storefront
        </Button>
      </header>

      {!isAdmin ? (
        <EmptyState
          title="Administrator authorization required"
          description="Only authenticated platform administrators can access user management, seller approval, order oversight, catalog moderation, and audit logs."
          actionLabel="Return to Storefront"
          onReset={() => navigate('/')}
        />
      ) : loading ? (
        <LoadingSkeletonGrid />
      ) : errorMsg ? (
        <ErrorBanner onRetry={() => void loadAdminData()} />
      ) : (
        <div className="nc-admin-stack">
          {overview && (
            <div className="nc-admin-metrics-grid">
              <Card padding="md">
                <div className="nc-admin-metric-label">Total Users</div>
                <div className="nc-admin-metric-value">{overview.totalUsers}</div>
              </Card>
              <Card padding="md">
                <div className="nc-admin-metric-label">Total Orders</div>
                <div className="nc-admin-metric-value">{overview.totalOrders}</div>
              </Card>
              <Card padding="md">
                <div className="nc-admin-metric-label">Pending Sellers</div>
                <div className="nc-admin-metric-value">{overview.sellers.pending}</div>
              </Card>
              <Card padding="md">
                <div className="nc-admin-metric-label">Approved Sellers</div>
                <div className="nc-admin-metric-value">{overview.sellers.approved}</div>
              </Card>
              <Card padding="md">
                <div className="nc-admin-metric-label">Active Products</div>
                <div className="nc-admin-metric-value">{overview.products.active}</div>
              </Card>
              <Card padding="md">
                <div className="nc-admin-metric-label">Audit Log Entries</div>
                <div className="nc-admin-metric-value">{overview.totalAuditLogs}</div>
              </Card>
            </div>
          )}

          {/* User Management */}
          <Card padding="lg">
            <div className="nc-admin-section-head">
              <h2 className="nc-admin-section-title">User Management ({usersTotal})</h2>
              <div className="nc-admin-filters">
                <Input
                  label="Search users"
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUsersPage(1);
                  }}
                  placeholder="Name or email"
                />
                <Select
                  label="Role"
                  value={userRoleFilter}
                  onChange={(e) => {
                    setUserRoleFilter(e.target.value);
                    setUsersPage(1);
                  }}
                  options={USER_ROLE_OPTIONS}
                />
                <Select
                  label="Account status"
                  value={userStatusFilter}
                  onChange={(e) => {
                    setUserStatusFilter(e.target.value);
                    setUsersPage(1);
                  }}
                  options={USER_STATUS_OPTIONS}
                />
              </div>
            </div>

            {usersLoading ? (
              <p className="nc-admin-row-meta" role="status">
                Loading user accounts...
              </p>
            ) : usersError ? (
              <ErrorBanner onRetry={() => void loadUsers()} />
            ) : users.length === 0 ? (
              <EmptyState
                title="No matching users found"
                description="Adjust your search query or role/status filters to view user accounts."
                actionLabel="Reset User Filters"
                onReset={() => {
                  setUserSearch('');
                  setUserRoleFilter('all');
                  setUserStatusFilter('all');
                  setUsersPage(1);
                }}
              />
            ) : (
              <>
                <div className="nc-admin-list">
                  {users.map((usr) => {
                    const isSelf =
                      usr.email.toLowerCase() === session.email.toLowerCase();
                    return (
                      <div key={usr.id} className="nc-admin-row">
                        <div className="nc-admin-row-main">
                          <div className="nc-admin-row-title">
                            {usr.name} {isSelf ? '(You)' : ''}
                          </div>
                          <div className="nc-admin-row-meta">
                            {usr.email} &bull; Joined{' '}
                            {new Date(usr.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="nc-admin-row-actions">
                          <Badge variant="neutral">{usr.role}</Badge>
                          <Badge variant={usr.isActive ? 'success' : 'error'}>
                            {usr.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                          <Button
                            size="sm"
                            variant={usr.isActive ? 'secondary' : 'primary'}
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'Administrators cannot disable their own account'
                                : undefined
                            }
                            onClick={() => setConfirmUserTarget(usr)}
                          >
                            {usr.isActive ? 'Disable' : 'Re-enable'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {usersTotalPages > 1 && (
                  <div style={{ marginTop: '16px' }}>
                    <Pagination
                      currentPage={usersPage}
                      totalPages={usersTotalPages}
                      onPageChange={setUsersPage}
                    />
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Order Oversight */}
          <Card padding="lg">
            <div className="nc-admin-section-head">
              <h2 className="nc-admin-section-title">
                Order Oversight ({ordersTotal})
              </h2>
              <div className="nc-admin-filters">
                <Select
                  label="Order status"
                  value={orderStatusFilter}
                  onChange={(e) => {
                    setOrderStatusFilter(e.target.value);
                    setOrdersPage(1);
                  }}
                  options={ORDER_STATUS_OPTIONS}
                />
              </div>
            </div>

            {ordersLoading ? (
              <p className="nc-admin-row-meta" role="status">
                Loading orders...
              </p>
            ) : ordersError ? (
              <ErrorBanner onRetry={() => void loadAdminOrders()} />
            ) : adminOrders.length === 0 ? (
              <EmptyState
                title="No orders found"
                description="No orders match the selected status filter."
                actionLabel="Show All Orders"
                onReset={() => {
                  setOrderStatusFilter('all');
                  setOrdersPage(1);
                }}
              />
            ) : (
              <>
                <div className="nc-admin-list">
                  {adminOrders.map((ord) => (
                    <div key={ord.id} className="nc-admin-row">
                      <div className="nc-admin-row-main">
                        <div className="nc-admin-row-title">{ord.orderNumber}</div>
                        <div className="nc-admin-row-meta">
                          {ord.customer.name}
                          {ord.customer.email ? ` (${ord.customer.email})` : ''} &bull;{' '}
                          {new Date(ord.createdAt).toLocaleDateString()} &bull;{' '}
                          {formatPrice(ord.totalUsd)} &bull; {ord.items.length} item
                          {ord.items.length === 1 ? '' : 's'}
                        </div>
                      </div>
                      <div className="nc-admin-row-actions">
                        <Badge variant="info">{formatPaymentStatus(ord.paymentMode)}</Badge>
                        <Badge variant="success" dot>
                          {ord.status}
                        </Badge>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void handleOpenOrderDetail(ord.id)}
                        >
                          View Details
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {ordersTotalPages > 1 && (
                  <div style={{ marginTop: '16px' }}>
                    <Pagination
                      currentPage={ordersPage}
                      totalPages={ordersTotalPages}
                      onPageChange={setOrdersPage}
                    />
                  </div>
                )}
              </>
            )}
          </Card>

          <Card padding="lg">
            <h2 className="nc-admin-section-title" style={{ marginBottom: '12px' }}>
              Seller Applications ({applications.length})
            </h2>
            {applications.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--nc-text-secondary)' }}>
                No seller applications submitted yet.
              </p>
            ) : (
              <div className="nc-admin-list">
                {applications.map((app) => (
                  <div key={app._id} className="nc-admin-row">
                    <div className="nc-admin-row-main">
                      <div className="nc-admin-row-title">{app.storeName}</div>
                      <div className="nc-admin-row-meta">
                        {app.specialty} &bull; {app.location}
                        {typeof app.userId === 'object' && app.userId !== null
                          ? ` • ${app.userId.email}`
                          : ''}
                      </div>
                    </div>
                    <div className="nc-admin-row-actions">
                      <Badge
                        variant={
                          app.status === 'approved'
                            ? 'success'
                            : app.status === 'rejected'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {app.status}
                      </Badge>
                      {app.status !== 'approved' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void handleReviewApplication(app._id, 'approved')}
                        >
                          Approve
                        </Button>
                      )}
                      {app.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setRejectTarget(app);
                            setRejectionReason('');
                          }}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="lg">
            <h2 className="nc-admin-section-title" style={{ marginBottom: '12px' }}>
              Catalog Moderation ({products.length})
            </h2>
            <div className="nc-admin-list">
              {products.map((prod) => (
                <div key={prod._id} className="nc-admin-row">
                  <div className="nc-admin-row-main">
                    <div className="nc-admin-row-title">{prod.title}</div>
                    <div className="nc-admin-row-meta">
                      {prod.sellerName} &bull; {formatPrice(prod.priceUsd)} &bull; Stock: {prod.stock}
                    </div>
                  </div>
                  <div className="nc-admin-row-actions">
                    <Badge variant={prod.status === 'active' ? 'success' : 'neutral'}>
                      {prod.status}
                    </Badge>
                    {prod.status !== 'active' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleModerateProduct(prod._id, 'active')}
                      >
                        Activate
                      </Button>
                    )}
                    {prod.status !== 'archived' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleModerateProduct(prod._id, 'archived')}
                      >
                        Archive
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Review Moderation */}
          <Card padding="lg">
            <div className="nc-admin-section-head">
              <h2 className="nc-admin-section-title">
                Review Moderation ({reviewsTotal})
              </h2>
              <div className="nc-admin-filters">
                <Select
                  label="Review status"
                  value={reviewStatusFilter}
                  onChange={(e) => {
                    setReviewStatusFilter(e.target.value);
                    setReviewsPage(1);
                  }}
                  options={REVIEW_STATUS_OPTIONS}
                />
                <Select
                  label="Rating"
                  value={reviewRatingFilter}
                  onChange={(e) => {
                    setReviewRatingFilter(e.target.value);
                    setReviewsPage(1);
                  }}
                  options={REVIEW_RATING_OPTIONS}
                />
              </div>
            </div>

            {reviewsLoading ? (
              <p className="nc-admin-row-meta" role="status">
                Loading reviews...
              </p>
            ) : reviewsError ? (
              <ErrorBanner onRetry={() => void loadAdminReviews()} />
            ) : adminReviews.length === 0 ? (
              <EmptyState
                title="No reviews found"
                description="No customer reviews match the selected status or rating filters."
                actionLabel="Reset Review Filters"
                onReset={() => {
                  setReviewStatusFilter('all');
                  setReviewRatingFilter('all');
                  setReviewsPage(1);
                }}
              />
            ) : (
              <>
                <div className="nc-admin-list">
                  {adminReviews.map((rev) => (
                    <div key={rev.id} className="nc-admin-row">
                      <div className="nc-admin-row-main">
                        <div className="nc-admin-row-title">
                          <span className="nc-admin-review-rating">★ {rev.rating}/5</span>{' '}
                          &bull; {rev.title}
                        </div>
                        <div className="nc-admin-row-meta">
                          Product:{' '}
                          {rev.product.slug ? (
                            <Link
                              to={`/products/${rev.product.slug}`}
                              className="nc-admin-review-product-link"
                            >
                              {rev.product.title}
                            </Link>
                          ) : (
                            rev.product.title
                          )}{' '}
                          &bull; By {rev.authorName} &bull;{' '}
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </div>
                        <p className="nc-admin-review-comment">{rev.comment}</p>
                      </div>
                      <div className="nc-admin-row-actions">
                        {rev.verifiedPurchase && (
                          <Badge variant="brand">Verified Purchase</Badge>
                        )}
                        <Badge
                          variant={rev.status === 'published' ? 'success' : 'warning'}
                        >
                          {rev.status}
                        </Badge>
                        {rev.status === 'published' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReviewModerationTarget({
                                review: rev,
                                nextStatus: 'hidden',
                              });
                              setReviewModerationReason('');
                            }}
                          >
                            Hide Review
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              setReviewModerationTarget({
                                review: rev,
                                nextStatus: 'published',
                              });
                              setReviewModerationReason('');
                            }}
                          >
                            Publish Review
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {reviewsTotalPages > 1 && (
                  <div style={{ marginTop: '16px' }}>
                    <Pagination
                      currentPage={reviewsPage}
                      totalPages={reviewsTotalPages}
                      onPageChange={setReviewsPage}
                    />
                  </div>
                )}
              </>
            )}
          </Card>

          {categoryNotice && (
            <div className="nc-admin-form-success" role="status">
              <span>{categoryNotice}</span>
              <button
                type="button"
                className="nc-section-link"
                onClick={() => setCategoryNotice(null)}
              >
                Dismiss
              </button>
            </div>
          )}
          {categoryActionError && (
            <div className="nc-admin-form-error" role="alert">
              <span>{categoryActionError}</span>
              <button
                type="button"
                className="nc-section-link"
                onClick={() => setCategoryActionError(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {authToken && (
            <AdminCategoriesSection
              token={authToken}
              onSuccessNotice={(msg) => {
                setCategoryActionError(null);
                setCategoryNotice(msg);
              }}
              onErrorNotice={(msg) => {
                setCategoryNotice(null);
                setCategoryActionError(msg);
              }}
              onAuditChanged={() => {
                if (authToken) {
                  void fetchAuditLogs(authToken)
                    .then((logs) => setAuditLogs(logs))
                    .catch(() => {});
                }
              }}
            />
          )}

          <Card padding="lg">
            <h2 className="nc-admin-section-title" style={{ marginBottom: '12px' }}>
              Recent Audit Logs ({auditLogs.length})
            </h2>
            <div className="nc-admin-list">
              {auditLogs.map((log) => (
                <div
                  key={log._id}
                  className="nc-admin-row"
                  style={{ fontSize: '13px' }}
                >
                  <span>
                    <strong>{log.action}</strong> &bull; {log.entityType} ({log.entityId})
                  </span>
                  <span style={{ color: 'var(--nc-text-secondary)' }}>
                    {log.actorEmail} ({log.actorRole}) &bull;{' '}
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Reject Seller Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.storeName ?? 'Seller Application'}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Input
            label="Rejection Reason"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Explain why this application needs revision"
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button variant="secondary" size="sm" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                rejectTarget &&
                void handleReviewApplication(rejectTarget._id, 'rejected', rejectionReason)
              }
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm User Status Modal */}
      <Modal
        open={Boolean(confirmUserTarget)}
        onClose={() => setConfirmUserTarget(null)}
        title={
          confirmUserTarget?.isActive
            ? `Disable Account: ${confirmUserTarget.name}`
            : `Re-enable Account: ${confirmUserTarget?.name ?? ''}`
        }
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmUserTarget(null)}
              disabled={updatingUserStatus}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={updatingUserStatus}
              onClick={() => void handleConfirmUserStatusToggle()}
            >
              {confirmUserTarget?.isActive ? 'Confirm Disable' : 'Confirm Re-enable'}
            </Button>
          </div>
        }
      >
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
          {confirmUserTarget?.isActive
            ? `Disabling ${confirmUserTarget.name} (${confirmUserTarget.email}) will immediately invalidate their active sessions.`
            : `Re-enabling ${confirmUserTarget?.name} (${confirmUserTarget?.email}) will allow them to sign in again.`}
        </p>
      </Modal>

      {/* Admin Order Detail Modal */}
      <Modal
        open={orderDetailOpen}
        onClose={() => {
          setOrderDetailOpen(false);
          setSelectedOrderDetail(null);
          setOrderDetailError(null);
        }}
        title={
          selectedOrderDetail
            ? `Admin Order Oversight — ${selectedOrderDetail.orderNumber}`
            : 'Admin Order Oversight'
        }
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOrderDetailOpen(false);
              setSelectedOrderDetail(null);
              setOrderDetailError(null);
            }}
          >
            Close
          </Button>
        }
      >
        {orderDetailLoading ? (
          <p className="nc-admin-row-meta" role="status">
            Loading order details...
          </p>
        ) : orderDetailError ? (
          <p className="nc-admin-row-meta" role="alert" style={{ color: 'var(--nc-error)' }}>
            {orderDetailError}
          </p>
        ) : selectedOrderDetail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="nc-admin-row-actions">
              <Badge variant="info">{formatPaymentStatus(selectedOrderDetail.paymentMode)}</Badge>
              <Badge variant="success" dot>
                Overall: {selectedOrderDetail.status}
              </Badge>
            </div>
            <div className="nc-admin-detail-grid">
              <div>
                <span className="nc-admin-detail-label">Customer</span>
                <strong>{selectedOrderDetail.customer.name}</strong>
                {selectedOrderDetail.customer.email && (
                  <div className="nc-admin-row-meta">{selectedOrderDetail.customer.email}</div>
                )}
              </div>
              <div>
                <span className="nc-admin-detail-label">Destination</span>
                <strong>
                  {selectedOrderDetail.shippingDestination.city},{' '}
                  {selectedOrderDetail.shippingDestination.country}
                </strong>
                <div className="nc-admin-row-meta">
                  {new Date(selectedOrderDetail.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
            <ul className="nc-admin-detail-items">
              {selectedOrderDetail.items.map((item) => (
                <li
                  key={`${item.productId}-${item.variant ?? 'default'}`}
                  className="nc-admin-detail-item"
                >
                  <div>
                    <strong>{item.title}</strong>
                    <div className="nc-admin-row-meta">
                      {item.sellerName} &bull; Qty {item.quantity}
                      {item.variant ? ` • ${item.variant}` : ''}
                    </div>
                  </div>
                  <div className="nc-admin-row-actions">
                    <Badge variant="neutral">Line: {item.lineStatus}</Badge>
                    <strong>{formatPrice(item.unitPriceUsd * item.quantity)}</strong>
                  </div>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>Total ({selectedOrderDetail.currency})</span>
              <span>{formatPrice(selectedOrderDetail.totalUsd)}</span>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Confirm Review Moderation Modal */}
      <Modal
        open={Boolean(reviewModerationTarget)}
        onClose={() => {
          if (!moderatingReview) {
            setReviewModerationTarget(null);
            setReviewModerationReason('');
          }
        }}
        title={
          reviewModerationTarget?.nextStatus === 'hidden'
            ? `Hide Review: ${reviewModerationTarget.review.title}`
            : `Publish Review: ${reviewModerationTarget?.review.title ?? ''}`
        }
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setReviewModerationTarget(null);
                setReviewModerationReason('');
              }}
              disabled={moderatingReview}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={moderatingReview}
              onClick={() => void handleConfirmReviewModeration()}
            >
              {reviewModerationTarget?.nextStatus === 'hidden'
                ? 'Confirm Hide'
                : 'Confirm Publish'}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
            {reviewModerationTarget?.nextStatus === 'hidden'
              ? `Hiding this review on "${reviewModerationTarget.review.product.title}" excludes it from public listings and recalculates the product rating.`
              : `Publishing this review on "${reviewModerationTarget?.review.product.title ?? ''}" restores it to public listings and recalculates the product rating.`}
          </p>
          <Input
            label="Moderation Reason (Optional)"
            value={reviewModerationReason}
            onChange={(e) => setReviewModerationReason(e.target.value)}
            placeholder="Optional note recorded in admin audit logs"
          />
        </div>
      </Modal>
    </StorefrontShell>
  );
}
