import type { ReactNode } from 'react';
import './Badge.css';

export type BadgeVariant = 'brand' | 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}

export function Badge({
  variant = 'neutral',
  dot = false,
  className = '',
  children,
}: BadgeProps) {
  return (
    <span className={`nc-ui-badge nc-ui-badge--${variant} ${className}`.trim()}>
      {dot && <span className="nc-ui-badge-dot" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
