import { Minus, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatMoney } from '../../data/mockStorefront';
import type { CartLineItem, CartReconciliationNotice } from '../../types/marketplace';
import type { CurrencyCode } from '../../types/storefront';
import { Badge, Button, Drawer, FallbackImage } from '../ui';
import './DemoCartDrawer.css';

interface DemoCartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartLineItem[];
  currency: CurrencyCode;
  subtotalUsd: number;
  notices?: CartReconciliationNotice[];
  syncing?: boolean;
  syncError?: string | null;
  onRetryMerge?: () => Promise<void>;
  onDismissNotice?: (productId: string, type: CartReconciliationNotice['type']) => void;
  onUpdateQuantity: (productId: string, quantity: number, variant?: string) => void;
  onRemoveItem: (productId: string, variant?: string) => void;
  onClearCart: () => void;
}

export function DemoCartDrawer({
  open,
  onClose,
  items,
  currency,
  subtotalUsd,
  notices = [],
  syncing = false,
  syncError = null,
  onRetryMerge,
  onDismissNotice,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: DemoCartDrawerProps) {
  const navigate = useNavigate();

  function handleNavigate(path: string) {
    onClose();
    navigate(path);
  }

  const footer = (
    <div className="nc-cart-drawer-footer">
      <div className="nc-cart-demo-notice">
        <ShieldAlert size={15} aria-hidden="true" />
        <span>Online payment is inactive — orders confirm as Payment Pending with no charge.</span>
      </div>

      <div className="nc-cart-subtotal-row">
        <span>Estimated Subtotal ({currency})</span>
        <strong>{formatMoney(subtotalUsd, currency)}</strong>
      </div>

      <div className="nc-cart-footer-actions">
        <Button
          variant="primary"
          fullWidth
          disabled={items.length === 0}
          onClick={() => handleNavigate('/checkout')}
        >
          Proceed to Checkout
        </Button>
        <Button
          variant="secondary"
          fullWidth
          onClick={() => handleNavigate('/cart')}
        >
          View Full Shopping Cart
        </Button>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" fullWidth onClick={onClearCart}>
            Clear Shopping Cart
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Shopping Cart (${items.reduce((s, i) => s + i.quantity, 0)})`}
      footer={footer}
    >
      {syncing && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '10px 12px',
            marginBottom: '12px',
            borderRadius: 'var(--nc-radius-sm)',
            border: '1px solid var(--nc-border)',
            backgroundColor: 'var(--nc-page-bg)',
            color: 'var(--nc-text-secondary)',
            fontSize: '13px',
          }}
        >
          Syncing and merging your cart...
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            marginBottom: '12px',
            borderRadius: 'var(--nc-radius-sm)',
            border: '1px solid var(--nc-error)',
            backgroundColor: 'var(--nc-surface)',
            color: 'var(--nc-error)',
            fontSize: '13px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span>{syncError}</span>
          {onRetryMerge && (
            <div>
              <Button
                size="sm"
                variant="secondary"
                loading={syncing}
                onClick={() => void onRetryMerge()}
              >
                Retry Cart Merge
              </Button>
            </div>
          )}
        </div>
      )}

      {notices.length > 0 && (
        <div className="nc-cart-reconcile-stack" role="status" aria-live="polite">
          {notices.map((notice) => (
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
              {onDismissNotice && (
                <button
                  type="button"
                  className="nc-cart-reconcile-dismiss"
                  aria-label={`Dismiss ${notice.title} notice`}
                  onClick={() => onDismissNotice(notice.productId, notice.type)}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="nc-cart-empty">
          <p className="nc-cart-empty-title">Your Shopping Cart is empty</p>
          <p className="nc-cart-empty-copy">
            Add curated items from the storefront to review live availability and
            multi-currency totals.
          </p>
        </div>
      ) : (
        <ul className="nc-cart-list">
          {items.map((item) => (
            <li key={`${item.productId}-${item.variant ?? 'default'}`} className="nc-cart-item">
              <FallbackImage
                src={item.imageUrl}
                alt={item.title}
                compact
              />
              <div className="nc-cart-item-body">
                <div className="nc-cart-item-top">
                  <div>
                    <span className="nc-cart-item-seller">{item.sellerName}</span>
                    <h3 className="nc-cart-item-title">{item.title}</h3>
                    {item.variant && <Badge variant="neutral">{item.variant}</Badge>}
                  </div>
                  <button
                    type="button"
                    className="nc-cart-remove"
                    onClick={() => onRemoveItem(item.productId, item.variant)}
                    aria-label={`Remove ${item.title} from Shopping Cart`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="nc-cart-item-bottom">
                  <div className="nc-qty-stepper" role="group" aria-label={`Quantity for ${item.title}`}>
                    <button
                      type="button"
                      className="nc-qty-btn"
                      disabled={item.quantity <= 1}
                      onClick={() => onUpdateQuantity(item.productId, item.quantity - 1, item.variant)}
                      aria-label={`Decrease quantity of ${item.title}`}
                    >
                      <Minus size={13} />
                    </button>
                    <span className="nc-qty-val">{item.quantity}</span>
                    <button
                      type="button"
                      className="nc-qty-btn"
                      disabled={item.quantity >= item.maxStock}
                      onClick={() => onUpdateQuantity(item.productId, item.quantity + 1, item.variant)}
                      aria-label={`Increase quantity of ${item.title}`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <strong className="nc-cart-item-price">
                    {formatMoney(item.unitPriceUsd * item.quantity, currency)}
                  </strong>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
