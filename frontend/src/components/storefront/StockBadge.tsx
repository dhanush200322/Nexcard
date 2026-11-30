import './StockBadge.css';

interface StockBadgeProps {
  stock: number;
}

export function StockBadge({ stock }: StockBadgeProps) {
  if (stock <= 0) {
    return (
      <span className="nc-stock-badge is-out">
        <span className="nc-stock-dot" aria-hidden="true" />
        Out of Stock
      </span>
    );
  }

  if (stock <= 5) {
    return (
      <span className="nc-stock-badge is-low">
        <span className="nc-stock-dot" aria-hidden="true" />
        Low Stock ({stock})
      </span>
    );
  }

  return (
    <span className="nc-stock-badge is-in">
      <span className="nc-stock-dot" aria-hidden="true" />
      In Stock
    </span>
  );
}
