import { LockKeyhole, Minus, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StorefrontShell } from '../components/layout/StorefrontShell';
import { EmptyState } from '../components/states/SystemStates';
import { Badge, Button, Card, FallbackImage, Modal } from '../components/ui';
import { useMarketplace } from '../context/useMarketplace';
import { formatMoney } from '../data/mockStorefront';
import './CartPage.css';

export function CartPage() {
  const navigate = useNavigate();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const {
    cartItems,
    cartCount,
    cartSubtotalUsd,
    cartNotices,
    cartSyncing,
    cartSyncError,
    retryCartMerge,
    dismissCartNotice,
    currency,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useMarketplace();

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
        <span>Shopping Cart</span>
      </nav>

      <header className="nc-cart-page-header nc-catalog-enter">
        <div>
          <h1 className="nc-catalog-title">Your Shopping Cart ({cartCount})</h1>
          <p className="nc-catalog-count">
            Quantities are bounded by studio inventory and totals recalculate automatically in {currency}.
          </p>
        </div>
        {cartItems.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setConfirmClearOpen(true)}>
            Clear Cart
          </Button>
        )}
      </header>

      {cartSyncing && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '12px 14px',
            marginBottom: '16px',
            borderRadius: 'var(--nc-radius-sm)',
            border: '1px solid var(--nc-border)',
            backgroundColor: 'var(--nc-surface)',
            color: 'var(--nc-text-secondary)',
            fontSize: '13px',
          }}
        >
          Syncing and merging your cart...
        </div>
      )}

      {cartSyncError && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            marginBottom: '16px',
            borderRadius: 'var(--nc-radius-sm)',
            border: '1px solid var(--nc-error)',
            backgroundColor: 'var(--nc-surface)',
            color: 'var(--nc-error)',
            fontSize: '13px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <span>{cartSyncError}</span>
          {retryCartMerge && (
            <Button
              size="sm"
              variant="secondary"
              loading={Boolean(cartSyncing)}
              onClick={() => void retryCartMerge()}
            >
              Retry Cart Merge
            </Button>
          )}
        </div>
      )}

      {cartNotices.length > 0 && (
        <div
          className="nc-cart-reconcile-stack"
          role="status"
          aria-live="polite"
          style={{ marginBottom: '16px' }}
        >
          {cartNotices.map((notice) => (
            <div key={`${notice.productId}:${notice.type}`} className="nc-cart-reconcile-banner">
              <div className="nc-cart-reconcile-copy">
                <strong>
                  {notice.type === 'price_changed'
                    ? 'Price updated'
                    : notice.type === 'stock_clamped'
                      ? 'Quantity adjusted'
                      : 'Item removed'}
                </strong>
                <span>{notice.message}</span>
              </div>
              <button
                type="button"
                className="nc-cart-reconcile-dismiss"
                aria-label={`Dismiss ${notice.title} notice`}
                onClick={() => dismissCartNotice(notice.productId, notice.type)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {cartItems.length === 0 ? (
        <EmptyState
          title="Your Shopping Cart is empty"
          description="Explore curated products from verified makers to build your order and review multi-currency totals."
          actionLabel="Continue Shopping"
          onReset={() => navigate('/catalog')}
        />
      ) : (
        <div className="nc-cart-layout">
          <section className="nc-cart-items-col" aria-label="Cart line items">
            <ul className="nc-cart-page-list">
              {cartItems.map((item) => (
                <li
                  key={`${item.productId}-${item.variant ?? 'default'}`}
                  className="nc-card nc-cart-row"
                >
                  <Link to={`/products/${item.slug}`} className="nc-cart-row-img">
                    <FallbackImage src={item.imageUrl} alt={item.title} compact />
                  </Link>

                  <div className="nc-cart-row-body">
                    <div className="nc-cart-row-top">
                      <div>
                        <span className="nc-cart-item-seller">{item.sellerName}</span>
                        <h2 className="nc-cart-row-title">
                          <Link to={`/products/${item.slug}`}>{item.title}</Link>
                        </h2>
                        <div className="nc-cart-row-badges">
                          {item.variant && <Badge variant="neutral">{item.variant}</Badge>}
                          {item.maxStock <= 5 && (
                            <Badge variant="warning" dot>
                              Low Stock ({item.maxStock} max)
                            </Badge>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="nc-cart-remove"
                        onClick={() => removeFromCart(item.productId, item.variant)}
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="nc-cart-row-bottom">
                      <div className="nc-cart-qty-group">
                        <div
                          className="nc-qty-stepper"
                          role="group"
                          aria-label={`Quantity for ${item.title}`}
                        >
                          <button
                            type="button"
                            className="nc-qty-btn"
                            disabled={item.quantity <= 1}
                            onClick={() =>
                              updateCartQuantity(item.productId, item.quantity - 1, item.variant)
                            }
                            aria-label={`Decrease quantity of ${item.title}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span className="nc-qty-val">{item.quantity}</span>
                          <button
                            type="button"
                            className="nc-qty-btn"
                            disabled={item.quantity >= item.maxStock}
                            onClick={() =>
                              updateCartQuantity(item.productId, item.quantity + 1, item.variant)
                            }
                            aria-label={`Increase quantity of ${item.title}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <span className="nc-cart-unit-price">
                          {formatMoney(item.unitPriceUsd, currency)} each
                        </span>
                      </div>

                      <strong className="nc-cart-line-total">
                        {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                      </strong>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <aside className="nc-cart-summary-col" aria-label="Order summary">
            <Card padding="md" className="nc-cart-summary-card">
              <div className="nc-summary-head">
                <h2 className="nc-summary-title">Order Summary</h2>
                <Badge variant="info">Payment Pending</Badge>
              </div>

              <dl className="nc-summary-rows">
                <div className="nc-summary-row">
                  <dt>Subtotal ({cartCount} items)</dt>
                  <dd>{formatMoney(cartSubtotalUsd, currency)}</dd>
                </div>
                <div className="nc-summary-row">
                  <dt>Estimated Shipping</dt>
                  <dd>Free</dd>
                </div>
                <div className="nc-summary-row">
                  <dt>Estimated Tax</dt>
                  <dd>{formatMoney(0, currency)}</dd>
                </div>
                <div className="nc-summary-row is-total">
                  <dt>Estimated Total ({currency})</dt>
                  <dd data-testid="cart-subtotal-value">
                    {formatMoney(cartSubtotalUsd, currency)}
                  </dd>
                </div>
              </dl>

              <div className="nc-cart-demo-notice">
                <ShieldAlert size={15} aria-hidden="true" />
                <span>Online card payments are inactive — orders record without charge.</span>
              </div>

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => navigate('/checkout')}
              >
                Continue to Checkout
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => navigate('/catalog')}
              >
                Continue Shopping
              </Button>

              <p className="nc-summary-footnote">
                <LockKeyhole size={13} aria-hidden="true" />
                <span>Totals are recalculated cleanly before order confirmation.</span>
              </p>
            </Card>
          </aside>
        </div>
      )}

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear Shopping Cart?"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConfirmClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                clearCart();
                setConfirmClearOpen(false);
              }}
            >
              Yes, Clear Cart
            </Button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--nc-text-secondary)' }}>
          Remove all {cartCount} item{cartCount === 1 ? '' : 's'} from your Shopping Cart?
        </p>
      </Modal>
    </StorefrontShell>
  );
}
