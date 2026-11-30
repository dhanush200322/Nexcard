import { CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState } from '../components/states/SystemStates';
import { Badge, Button, Card, FallbackImage } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatMoney } from '../data/mockStorefront';
import type { OrderStatus } from '../types/marketplace';
import './OrdersPage.css';

const TIMELINE_STEPS: OrderStatus[] = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];

export function OrdersPage() {
  const navigate = useNavigate();
  const { orders, currency } = useMarketplace();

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
          <h1 className="nc-catalog-title">Your Demo Orders</h1>
          <p className="nc-catalog-count">
            Customer order snapshots and tracking timeline (Demo / Unpaid MVP mode).
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/catalog')}>
          Continue Shopping
        </Button>
      </header>

      {orders.length === 0 ? (
        <EmptyState
          title="No demo orders yet"
          description="Place an unpaid demo order from your cart to view your order snapshot and tracking timeline."
          actionLabel="Browse Catalog"
          onReset={() => navigate('/catalog')}
        />
      ) : (
        <div className="nc-orders-list">
        {orders.map((order) => {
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
                  <Badge variant="info">DEMO / UNPAID</Badge>
                  <Badge variant="success" dot>
                    {order.status}
                  </Badge>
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
                    <strong className="nc-order-item-total">
                      {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                    </strong>
                  </li>
                ))}
              </ul>

              <div className="nc-order-card-foot">
                <span className="nc-order-meta">Immutable purchase-time snapshot</span>
                <span className="nc-order-total">
                  Total ({currency}): <strong>{formatMoney(order.totalUsd, currency)}</strong>
                </span>
              </div>
            </Card>
          );
        })}
        </div>
      )}
    </StorefrontShell>
  );
}
