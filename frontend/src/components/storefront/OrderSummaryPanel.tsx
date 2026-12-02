import { LockKeyhole } from 'lucide-react';
import { formatMoney } from '../../data/mockStorefront';
import type { CurrencyCode } from '../../types/storefront';
import { Badge, Card, FallbackImage } from '../ui';
import './OrderSummaryPanel.css';

export interface OrderSummaryLineItem {
  productId: string;
  title: string;
  sellerName?: string;
  unitPriceUsd: number;
  quantity: number;
  variant?: string;
  imageUrl?: string;
}

interface OrderSummaryPanelProps {
  items: OrderSummaryLineItem[];
  totalCount: number;
  subtotalUsd: number;
  shippingUsd?: number;
  totalUsd: number;
  currency: CurrencyCode;
  isBuyNowMode?: boolean;
}

export function OrderSummaryPanel({
  items,
  totalCount,
  subtotalUsd,
  shippingUsd = 0,
  totalUsd,
  currency,
  isBuyNowMode = false,
}: OrderSummaryPanelProps) {
  return (
    <Card padding="md" className="nc-order-summary-card">
      <div className="nc-order-summary-head">
        <h2 className="nc-summary-title">Order Summary</h2>
        <div className="nc-order-summary-badges">
          {isBuyNowMode && <Badge variant="brand">Direct Buy Now</Badge>}
          <Badge variant="info">Payment Pending</Badge>
        </div>
      </div>

      {items.length > 0 && (
        <ul className="nc-order-summary-items" aria-label="Order summary items">
          {items.map((item) => {
            const lineSubtotalUsd = item.unitPriceUsd * item.quantity;
            return (
              <li
                key={`${item.productId}-${item.variant ?? 'default'}`}
                className="nc-order-summary-item"
              >
                <div className="nc-order-summary-thumb">
                  <FallbackImage src={item.imageUrl} alt={item.title} compact />
                </div>
                <div className="nc-order-summary-item-info">
                  <div className="nc-order-summary-item-title">{item.title}</div>
                  <div className="nc-order-summary-item-meta">
                    {item.variant && (
                      <span className="nc-order-summary-variant">{item.variant}</span>
                    )}
                    <span>
                      Qty {item.quantity} &times; {formatMoney(item.unitPriceUsd, currency)}
                    </span>
                  </div>
                </div>
                <div className="nc-order-summary-item-price">
                  {formatMoney(lineSubtotalUsd, currency)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <dl className="nc-order-summary-breakdown">
        <div className="nc-order-summary-row">
          <dt>Items ({totalCount})</dt>
          <dd>{formatMoney(subtotalUsd, currency)}</dd>
        </div>
        <div className="nc-order-summary-row">
          <dt>Shipping</dt>
          <dd>{shippingUsd > 0 ? formatMoney(shippingUsd, currency) : 'Free'}</dd>
        </div>
        <div className="nc-order-summary-divider" role="separator" />
        <div className="nc-order-summary-row is-total">
          <dt>Total ({currency})</dt>
          <dd>{formatMoney(totalUsd, currency)}</dd>
        </div>
      </dl>

      <p className="nc-order-summary-footnote">
        <LockKeyhole size={13} aria-hidden="true" />
        <span>
          {items.length} line item{items.length === 1 ? '' : 's'} &bull; No online payment collected
        </span>
      </p>
    </Card>
  );
}
