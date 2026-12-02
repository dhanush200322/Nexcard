import './SystemStates.css';

export function LoadingSkeletonGrid() {
  return (
    <section
      className="nc-section"
      aria-label="Loading featured products"
      aria-busy="true"
    >
      <div className="nc-products-grid">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="nc-card nc-skeleton-card">
            <div className="nc-skeleton-block nc-skeleton-img" />
            <div className="nc-skeleton-block nc-skeleton-line-sm" />
            <div className="nc-skeleton-block nc-skeleton-line-md" />
            <div className="nc-skeleton-block nc-skeleton-btn" />
          </div>
        ))}
      </div>
    </section>
  );
}

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onReset: () => void;
}

export function EmptyState({
  title = 'No matching products found',
  description = 'Try clearing your active category filters or searching another keyword.',
  actionLabel = 'Reset Filters',
  onReset,
}: EmptyStateProps) {
  return (
    <section className="nc-card nc-empty-state" role="status" aria-live="polite">
      <h3 className="nc-empty-title">{title}</h3>
      <p className="nc-empty-desc">{description}</p>
      <button type="button" className="nc-btn nc-btn-primary nc-btn-sm" onClick={onReset}>
        {actionLabel}
      </button>
    </section>
  );
}

interface ErrorBannerProps {
  message?: string;
  onRetry: () => void;
}

export function ErrorBanner({
  message = 'The catalog service is temporarily unavailable. Safe fallback state shown with no internal error details.',
  onRetry,
}: ErrorBannerProps) {
  return (
    <section className="nc-state-banner is-error" role="alert">
      <div className="nc-state-banner-header">
        <span className="nc-state-dot" aria-hidden="true" />
        <strong>Unable to load featured products</strong>
      </div>
      <p className="nc-state-banner-copy">{message}</p>
      <button type="button" className="nc-btn nc-btn-danger nc-btn-sm" onClick={onRetry}>
        Retry Request
      </button>
    </section>
  );
}

interface SuccessBannerProps {
  title: string;
  message: string;
  demoCartCount: number;
  onDismiss: () => void;
  onViewCart?: () => void;
}

export function SuccessBanner({
  title,
  message,
  demoCartCount,
  onDismiss,
  onViewCart,
}: SuccessBannerProps) {
  return (
    <section className="nc-state-banner is-success" role="status" aria-live="polite">
      <div className="nc-state-banner-top">
        <div className="nc-state-banner-header">
          <span className="nc-state-dot" aria-hidden="true" />
          <strong>{title}</strong>
        </div>
        <button
          type="button"
          className="nc-banner-dismiss"
          onClick={onDismiss}
          aria-label="Dismiss confirmation"
        >
          Dismiss
        </button>
      </div>
      <p className="nc-state-banner-copy">{message}</p>
      <div className="nc-state-banner-actions">
        <button type="button" className="nc-btn nc-btn-primary nc-btn-sm" onClick={onViewCart}>
          View Shopping Cart ({demoCartCount})
        </button>
      </div>
    </section>
  );
}
