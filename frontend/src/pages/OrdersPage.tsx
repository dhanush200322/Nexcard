import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState, ErrorBanner, LoadingSkeletonGrid } from '../components/states/SystemStates';
import { Badge, Button, Card, FallbackImage, Modal, Pagination } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatMoney, formatPaymentStatus } from '../data/mockStorefront';
import {
  fetchServerOrderById,
  fetchServerOrdersPage,
} from '../services/authCartOrderApi';
import type { DemoOrder, OrderStatus } from '../types/marketplace';
import './OrdersPage.css';

const TIMELINE_STEPS: OrderStatus[] = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];
const ORDERS_PER_PAGE = 5;

export function OrdersPage() {
  const navigate = useNavigate();
  const { authToken, orders: contextOrders, currency } = useMarketplace();

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [serverOrders, setServerOrders] = useState<DemoOrder[]>([]);
  const [loading, setLoading] = useState(Boolean(authToken));
  const [loadError, setLoadError] = useState(false);

  // Order detail modal state
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [detailOrder, setDetailOrder] = useState<DemoOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadOrdersPage = useCallback(
    async (targetPage: number) => {
      if (!authToken) {
        setLoading(false);
        setLoadError(false);
        return;
      }
      setLoading(true);
      setLoadError(false);
      try {
        const res = await fetchServerOrdersPage(authToken, {
          page: targetPage,
          limit: ORDERS_PER_PAGE,
        });
        setServerOrders(res.items);
        setTotalPages(res.pagination.totalPages);
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    [authToken]
  );

  useEffect(() => {
    void loadOrdersPage(page);
  }, [loadOrdersPage, page]);

  const loadOrderDetail = useCallback(
    async (orderId: string, fallbackSnapshot?: DemoOrder) => {
      setSelectedOrderId(orderId);
      setDetailOpen(true);
      if (!authToken) {
        setDetailOrder(fallbackSnapshot ?? null);
        setDetailLoading(false);
        setDetailError(null);
        return;
      }
      setDetailLoading(true);
      setDetailError(null);
      try {
        const full = await fetchServerOrderById(authToken, orderId);
        setDetailOrder(full);
      } catch (err) {
        setDetailOrder(null);
        setDetailError(err instanceof Error ? err.message : 'Unable to load order details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [authToken]
  );

  const displayedOrders = authToken ? serverOrders : contextOrders;
  const displayedTotalPages = authToken ? totalPages : 1;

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
        <span>Orders</span>
      </nav>

      <header className="nc-orders-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">Your Orders</h1>
          <p className="nc-catalog-count">
            Order history, locked pricing receipts, and fulfillment tracking timeline.
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/catalog')}>
          Continue Shopping
        </Button>
      </header>

      {loading ? (
        <LoadingSkeletonGrid />
      ) : loadError ? (
        <ErrorBanner onRetry={() => void loadOrdersPage(page)} />
      ) : displayedOrders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Place an order from your shopping cart to view your receipt and fulfillment timeline."
          actionLabel="Browse Catalog"
          onReset={() => navigate('/catalog')}
        />
      ) : (
        <>
          <div className="nc-orders-list">
            {displayedOrders.map((order) => {
              const activeIndex = TIMELINE_STEPS.indexOf(order.status);
              return (
                <Card key={order.id} padding="md" className="nc-order-card">
                  <div className="nc-order-card-head">
                    <div>
                      <h2 className="nc-order-number">{order.orderNumber}</h2>
                      <p className="nc-order-meta">
                        Placed {new Date(order.createdAt).toLocaleDateString()} &bull; Ship to{' '}
                        {order.shippingAddress.fullName} ({order.shippingAddress.city},{' '}
                        {order.shippingAddress.country})
                      </p>
                    </div>
                    <div className="nc-order-badges">
                      <Badge variant="info">{formatPaymentStatus(order.paymentMode)}</Badge>
                      <Badge variant="success" dot>
                        Order: {order.status}
                      </Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void loadOrderDetail(order.id, order)}
                      >
                        View Details
                      </Button>
                    </div>
                  </div>

                  <ol className="nc-order-timeline" aria-label={`Status timeline for ${order.orderNumber}`}>
                    {TIMELINE_STEPS.map((stepName, idx) => {
                      const completed = idx <= activeIndex;
                      return (
                        <li
                          key={stepName}
                          className={`nc-timeline-step ${completed ? 'is-done' : ''}`}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{stepName}</span>
                        </li>
                      );
                    })}
                  </ol>

                  <ul className="nc-order-items">
                    {order.items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variant ?? 'default'}`}
                        className="nc-order-item-row"
                      >
                        <FallbackImage src={item.imageUrl} alt={item.title} compact />
                        <div className="nc-order-item-info">
                          <strong>{item.title}</strong>
                          <span>
                            {item.sellerName} &bull; Qty {item.quantity}
                            {item.variant ? ` • ${item.variant}` : ''}
                          </span>
                        </div>
                        <Badge variant="neutral">
                          Item: {item.lineStatus ?? order.status}
                        </Badge>
                        <strong className="nc-order-item-total">
                          {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                        </strong>
                      </li>
                    ))}
                  </ul>

                  <div className="nc-order-card-foot">
                    <span className="nc-order-meta">Locked purchase-time pricing</span>
                    <span className="nc-order-total">
                      Total ({currency}): <strong>{formatMoney(order.totalUsd, currency)}</strong>
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>

          {displayedTotalPages > 1 && (
            <div style={{ marginTop: '20px' }}>
              <Pagination
                currentPage={page}
                totalPages={displayedTotalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}

      <Modal
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setDetailOrder(null);
          setDetailError(null);
        }}
        title={detailOrder ? `Order Details — ${detailOrder.orderNumber}` : 'Order Details'}
        footer={
          <Button
            variant="secondary"
            onClick={() => {
              setDetailOpen(false);
              setDetailOrder(null);
              setDetailError(null);
            }}
          >
            Close
          </Button>
        }
      >
        {detailLoading ? (
          <p className="nc-order-meta" role="status">
            Loading order details...
          </p>
        ) : detailError ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <p className="nc-order-meta" role="alert" style={{ color: 'var(--nc-error)' }}>
              {detailError}
            </p>
            {selectedOrderId && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void loadOrderDetail(selectedOrderId)}
              >
                Retry
              </Button>
            )}
          </div>
        ) : detailOrder ? (
          <div className="nc-order-detail-modal">
            <div className="nc-order-badges">
              <Badge variant="info">{formatPaymentStatus(detailOrder.paymentMode)}</Badge>
              <Badge variant="success" dot>
                Overall Status: {detailOrder.status}
              </Badge>
            </div>

            <div className="nc-order-detail-summary">
              <div>
                <span className="nc-order-detail-label">Placed On</span>
                <strong>{new Date(detailOrder.createdAt).toLocaleString()}</strong>
              </div>
              <div>
                <span className="nc-order-detail-label">Shipping Destination</span>
                <strong>
                  {detailOrder.shippingAddress.fullName}, {detailOrder.shippingAddress.street},{' '}
                  {detailOrder.shippingAddress.city}
                  {detailOrder.shippingAddress.postalCode
                    ? ` ${detailOrder.shippingAddress.postalCode}`
                    : ''}
                  , {detailOrder.shippingAddress.country}
                </strong>
              </div>
            </div>

            <ol
              className="nc-order-timeline"
              aria-label={`Detailed status timeline for ${detailOrder.orderNumber}`}
            >
              {TIMELINE_STEPS.map((stepName, idx) => {
                const completed = idx <= TIMELINE_STEPS.indexOf(detailOrder.status);
                return (
                  <li
                    key={stepName}
                    className={`nc-timeline-step ${completed ? 'is-done' : ''}`}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{stepName}</span>
                  </li>
                );
              })}
            </ol>

            <ul className="nc-order-items">
              {detailOrder.items.map((item) => (
                <li
                  key={`${item.productId}-${item.variant ?? 'default'}`}
                  className="nc-order-item-row"
                >
                  <FallbackImage src={item.imageUrl} alt={item.title} compact />
                  <div className="nc-order-item-info">
                    {item.slug ? (
                      <Link
                        to={`/products/${item.slug}`}
                        style={{ fontWeight: 600, color: 'var(--nc-brand-primary)' }}
                        onClick={() => setDetailOpen(false)}
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <strong>{item.title}</strong>
                    )}
                    <span>
                      {item.sellerName} &bull; Qty {item.quantity}
                      {item.variant ? ` • ${item.variant}` : ''}
                    </span>
                  </div>
                  <Badge variant="neutral">
                    Item: {item.lineStatus ?? detailOrder.status}
                  </Badge>
                  <strong className="nc-order-item-total">
                    {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                  </strong>
                </li>
              ))}
            </ul>

            <div className="nc-order-detail-totals">
              <div className="nc-order-detail-total-row">
                <span>Subtotal</span>
                <span>{formatMoney(detailOrder.subtotalUsd, currency)}</span>
              </div>
              <div className="nc-order-detail-total-row">
                <span>Shipping</span>
                <span>{formatMoney(detailOrder.shippingUsd, currency)}</span>
              </div>
              <div className="nc-order-detail-total-row">
                <strong>Total ({currency})</strong>
                <strong>{formatMoney(detailOrder.totalUsd, currency)}</strong>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </StorefrontShell>
  );
}
