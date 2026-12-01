import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  ariaLabel?: string;
}

type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

function buildVisiblePages(currentPage: number, totalPages: number): PaginationToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const tokens: PaginationToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-start');
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push('ellipsis-end');
  }
  tokens.push(totalPages);
  return tokens;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  ariaLabel = 'Catalog pagination',
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = buildVisiblePages(currentPage, totalPages);

  return (
    <nav className="nc-ui-pagination" aria-label={ariaLabel}>
      <button
        type="button"
        className="nc-ui-page-btn"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>Prev</span>
      </button>

      <div className="nc-ui-page-numbers">
        {pages.map((token) => {
          if (typeof token !== 'number') {
            return (
              <span key={token} className="nc-ui-page-ellipsis" aria-hidden="true">
                &hellip;
              </span>
            );
          }
          const active = token === currentPage;
          return (
            <button
              key={token}
              type="button"
              className={`nc-ui-page-btn ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onPageChange(token)}
            >
              {token}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="nc-ui-page-btn"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        aria-label="Next page"
      >
        <span>Next</span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
