import './NexCartLogo.css';

export interface NexCartLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  tone?: 'default' | 'inverse';
  className?: string;
}

export function NexCartLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
  tone = 'default',
  className = '',
}: NexCartLogoProps) {
  return (
    <span
      className={`nc-logo-lockup nc-logo-lockup--${size} nc-logo-lockup--${tone} ${className}`.trim()}
    >
      <span className="nc-logo-emblem" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none" className="nc-logo-svg">
          <rect className="nc-logo-bg" width="64" height="64" rx="16" />
          <rect
            className="nc-logo-rim"
            x="2"
            y="2"
            width="60"
            height="60"
            rx="14"
            strokeWidth="1.5"
          />
          <path
            className="nc-logo-n"
            d="M17 43V22.5C17 20.567 18.567 19 20.5 19H21.4C22.7 19 23.9 19.72 24.5 20.86L35.8 41.2C36.35 42.2 37.75 41.8 37.75 40.66V21.5"
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="nc-logo-arc"
            d="M27 47.5C33.5 50.8 42.2 49.4 47.2 43.2C48.8 41.2 49.8 38.8 50.2 36.2"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <circle className="nc-logo-node" cx="48.5" cy="21" r="4.2" />
        </svg>
      </span>

      {showWordmark && (
        <span className="nc-logo-wordmark-wrap">
          <span className="nc-logo-wordmark">
            <span className="nc-logo-word-nex">Nex</span>
            <span className="nc-logo-word-cart">Cart</span>
          </span>
          {subtitle && <span className="nc-logo-subtitle">{subtitle}</span>}
        </span>
      )}
    </span>
  );
}
