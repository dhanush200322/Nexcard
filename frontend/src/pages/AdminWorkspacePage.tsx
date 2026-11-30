import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState, ErrorBanner, LoadingSkeletonGrid } from '../components/states/SystemStates';
import { Badge, Button, Card, Input, Modal } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import {
  fetchAdminOverview,
  fetchAdminProducts,
  fetchAuditLogs,
  fetchSellerApplications,
  moderateAdminProductStatus,
  reviewSellerApplication,
  type AdminApplicationDto,
  type AdminOverviewDto,
  type AuditLogDto,
  type SellerProductDto,
} from '../services/sellerAdminApi';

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

  const isAdmin = Boolean(authToken && session.role === 'admin');

  const loadAdminData = useCallback(async () => {
    if (!authToken || session.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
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
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [authToken, session.role]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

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
      await loadAdminData();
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
            Review seller applications, moderate product statuses, and inspect protected action audit logs.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/')}>
          Back to Storefront
        </Button>
      </header>

      {!isAdmin ? (
        <EmptyState
          title="Administrator authorization required"
          description="Only authenticated platform administrators can access seller approval, catalog moderation, and audit logs."
          actionLabel="Return to Storefront"
          onReset={() => navigate('/')}
        />
      ) : loading ? (
        <LoadingSkeletonGrid />
      ) : errorMsg ? (
        <ErrorBanner onRetry={() => void loadAdminData()} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {overview && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '16px',
              }}
            >
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Pending Sellers
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {overview.sellers.pending}
                </div>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Approved Sellers
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {overview.sellers.approved}
                </div>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Active Products
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {overview.products.active}
                </div>
              </Card>
              <Card padding="md">
                <div style={{ fontSize: '12px', color: 'var(--nc-text-secondary)' }}>
                  Audit Log Entries
                </div>
                <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
                  {overview.totalAuditLogs}
                </div>
              </Card>
            </div>
          )}

          <Card padding="lg">
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>
              Seller Applications ({applications.length})
            </h2>
            {applications.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--nc-text-secondary)' }}>
                No seller applications submitted yet.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {applications.map((app) => (
                  <div
                    key={app._id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      paddingBottom: '12px',
                      borderBottom: '1px solid var(--nc-border)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{app.storeName}</div>
                      <div style={{ fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                        {app.specialty} &bull; {app.location}
                        {typeof app.userId === 'object' && app.userId !== null
                          ? ` • ${app.userId.email}`
                          : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>
              Catalog Moderation ({products.length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {products.map((prod) => (
                <div
                  key={prod._id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    paddingBottom: '10px',
                    borderBottom: '1px solid var(--nc-border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{prod.title}</div>
                    <div style={{ fontSize: '13px', color: 'var(--nc-text-secondary)' }}>
                      {prod.sellerName} &bull; {formatPrice(prod.priceUsd)} &bull; Stock: {prod.stock}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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

          <Card padding="lg">
            <h2 style={{ margin: '0 0 12px', fontSize: '18px' }}>
              Recent Audit Logs ({auditLogs.length})
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {auditLogs.map((log) => (
                <div
                  key={log._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                    fontSize: '13px',
                    paddingBottom: '8px',
                    borderBottom: '1px solid var(--nc-border)',
                  }}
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
    </StorefrontShell>
  );
}
