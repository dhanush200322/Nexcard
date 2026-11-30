import type { ProductVisualKind } from '../../types/storefront';
import './ProductVisual.css';

interface ProductVisualProps {
  kind: ProductVisualKind;
  tag?: string;
  compact?: boolean;
}

export function ProductVisual({ kind, tag, compact = false }: ProductVisualProps) {
  return (
    <div
      className={`nc-product-visual ${compact ? 'is-compact' : ''}`}
      aria-hidden="true"
    >
      <div className="nc-visual-stage">
        {tag && <span className="nc-visual-tag">{tag}</span>}
        <svg
          className="nc-visual-svg"
          viewBox="0 0 160 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {kind === 'headphones' && (
            <>
              <path
                d="M44 58V46C44 26.1 60.1 10 80 10C99.9 10 116 26.1 116 46V58"
                stroke="#263B35"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <rect x="34" y="48" width="18" height="36" rx="8" fill="#263B35" />
              <rect x="48" y="52" width="8" height="28" rx="4" fill="#68716B" />
              <rect x="108" y="48" width="18" height="36" rx="8" fill="#263B35" />
              <rect x="104" y="52" width="8" height="28" rx="4" fill="#68716B" />
            </>
          )}
          {kind === 'lamp' && (
            <>
              <circle cx="96" cy="54" r="24" fill="#FFFFFF" />
              <rect x="42" y="80" width="46" height="8" rx="4" fill="#263B35" />
              <rect x="58" y="34" width="7" height="48" rx="3.5" fill="#252B28" />
              <rect x="58" y="22" width="44" height="7" rx="3.5" fill="#263B35" />
              <rect x="86" y="20" width="28" height="16" rx="6" fill="#263B35" />
            </>
          )}
          {kind === 'pourover' && (
            <>
              <rect x="44" y="82" width="72" height="6" rx="3" fill="#68716B" />
              <rect x="60" y="46" width="40" height="36" rx="8" fill="#FFFFFF" stroke="#263B35" strokeWidth="3" />
              <rect x="64" y="64" width="32" height="14" rx="4" fill="#263B35" />
              <rect x="54" y="16" width="52" height="8" rx="4" fill="#263B35" />
              <path d="M62 24H98L88 46H72L62 24Z" fill="#263B35" />
            </>
          )}
          {(kind === 'deskpad' || kind === 'spotlight') && (
            <>
              <rect x="20" y="22" width="120" height="58" rx="8" fill="#263B35" />
              <rect x="25" y="27" width="110" height="48" rx="5" stroke="#E9EFEC" strokeWidth="1.5" />
              <rect x="36" y="38" width="56" height="22" rx="4" fill="#FFFFFF" />
              <rect x="102" y="39" width="16" height="24" rx="7" fill="#FFFFFF" />
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
