import { useEffect, useState } from 'react';
import type { ProductVisualKind } from '../../types/storefront';
import { ProductVisual } from '../storefront/ProductVisual';
import './FallbackImage.css';

export interface FallbackImageProps {
  src?: string;
  alt: string;
  fallbackKind?: ProductVisualKind;
  fallbackTag?: string;
  compact?: boolean;
  eager?: boolean;
  className?: string;
}

export function FallbackImage({
  src,
  alt,
  fallbackKind = 'deskpad',
  fallbackTag,
  compact = false,
  eager = false,
  className = '',
}: FallbackImageProps) {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  if (failed || !src) {
    return (
      <div className={`nc-fallback-wrap ${className}`.trim()} role="img" aria-label={alt}>
        <ProductVisual kind={fallbackKind} tag={fallbackTag} compact={compact} />
      </div>
    );
  }

  return (
    <div
      className={`nc-image-frame ${compact ? 'is-compact' : ''} ${className}`.trim()}
    >
      <img
        src={src}
        alt={alt}
        className="nc-image-el"
        loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
      />
      {fallbackTag && !compact && <span className="nc-image-tag">{fallbackTag}</span>}
    </div>
  );
}
