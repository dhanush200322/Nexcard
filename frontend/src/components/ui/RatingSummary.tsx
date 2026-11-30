import { Star } from 'lucide-react';
import './RatingSummary.css';

export interface RatingSummaryProps {
  rating: number;
  reviewCount?: number;
  compact?: boolean;
}

export function RatingSummary({
  rating,
  reviewCount,
  compact = false,
}: RatingSummaryProps) {
  return (
    <div
      className={`nc-ui-rating ${compact ? 'is-compact' : ''}`}
      aria-label={`Rated ${rating.toFixed(1)} out of 5${
        reviewCount !== undefined ? ` from ${reviewCount} reviews` : ''
      }`}
    >
      <Star size={14} className="nc-ui-rating-star" aria-hidden="true" />
      <span className="nc-ui-rating-score">{rating.toFixed(1)}</span>
      {reviewCount !== undefined && (
        <span className="nc-ui-rating-count">({reviewCount})</span>
      )}
    </div>
  );
}
