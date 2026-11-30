import type { ReactNode } from 'react';
import { useRevealOnce } from '../../hooks/useRevealOnce';
import './RevealSection.css';

interface RevealSectionProps {
  children: ReactNode;
  className?: string;
}

export function RevealSection({ children, className = '' }: RevealSectionProps) {
  const { ref, revealed } = useRevealOnce<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className={`nc-reveal ${revealed ? 'is-visible' : ''} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
