import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { useMarketplace } from '../../context/useMarketplace';
import {
  deleteProductReview,
  fetchProductReviews,
  fetchReviewEligibility,
  submitProductReview,
  updateProductReview,
  type ProductReviewDto,
  type ReviewEligibilityDto,
} from '../../services/reviewApi';
import type { ProductReviewItem } from '../../types/storefront';
import { ErrorBanner } from '../states/SystemStates';
import { Button, Card, Input, Pagination, RatingSummary } from '../ui';
import './ProductReviewsSection.css';

interface ProductReviewsSectionProps {
  productIdOrSlug: string;
  liveApi: boolean;
  fallbackRating?: number;
  fallbackReviewCount?: number;
  fallbackReviews?: ProductReviewItem[];
  onSummaryUpdated?: (rating: number, reviewCount: number) => void;
}

const REVIEWS_PER_PAGE = 5;

export function ProductReviewsSection({
  productIdOrSlug,
  liveApi,
  fallbackRating = 0,
  fallbackReviewCount = 0,
  fallbackReviews = [],
  onSummaryUpdated,
}: ProductReviewsSectionProps) {
  const formId = useId();
  const { authToken, openAuthModal, pushToast } = useMarketplace();
  const onSummaryUpdatedRef = useRef(onSummaryUpdated);
  useEffect(() => {
    onSummaryUpdatedRef.current = onSummaryUpdated;
  }, [onSummaryUpdated]);

  const [reviews, setReviews] = useState<ProductReviewDto[]>([]);
  const [averageRating, setAverageRating] = useState<number>(fallbackRating);
  const [reviewCount, setReviewCount] = useState<number>(fallbackReviewCount);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState<boolean>(liveApi);
  const [loadError, setLoadError] = useState<boolean>(false);

  const [eligibility, setEligibility] = useState<ReviewEligibilityDto | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState<boolean>(false);

  // Form state (create or edit own review)
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadReviews = useCallback(
    async (targetPage: number, signal?: AbortSignal) => {
      if (!liveApi) {
        setLoading(false);
        setLoadError(false);
        return;
      }
      setLoading(true);
      setLoadError(false);
      try {
        const res = await fetchProductReviews(
          productIdOrSlug,
          { page: targetPage, limit: REVIEWS_PER_PAGE },
          signal
        );
        setReviews(res.items);
        setAverageRating(res.averageRating);
        setReviewCount(res.reviewCount);
        setTotalPages(res.pagination.totalPages);
        onSummaryUpdatedRef.current?.(res.averageRating, res.reviewCount);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    },
    [liveApi, productIdOrSlug]
  );

  const loadEligibility = useCallback(
    async (signal?: AbortSignal) => {
      if (!liveApi || !authToken) {
        setEligibility(null);
        return;
      }
      setEligibilityLoading(true);
      try {
        const res = await fetchReviewEligibility(authToken, productIdOrSlug, signal);
        setEligibility(res);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setEligibility(null);
      } finally {
        setEligibilityLoading(false);
      }
    },
    [authToken, liveApi, productIdOrSlug]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadReviews(page, controller.signal);
    return () => controller.abort();
  }, [loadReviews, page]);

  useEffect(() => {
    const controller = new AbortController();
    void loadEligibility(controller.signal);
    return () => controller.abort();
  }, [loadEligibility]);

  function startEdit(review: ProductReviewDto) {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setTitle(review.title);
    setComment(review.comment);
    setFormError(null);
  }

  function cancelEdit() {
    setEditingReviewId(null);
    setRating(5);
    setTitle('');
    setComment('');
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!authToken) {
      openAuthModal();
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedComment = comment.trim();
    if (rating < 1 || rating > 5) {
      setFormError('Please select a rating between 1 and 5 stars.');
      return;
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setFormError('Review title must be between 3 and 120 characters.');
      return;
    }
    if (trimmedComment.length < 10 || trimmedComment.length > 1200) {
      setFormError('Review comment must be between 10 and 1,200 characters.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      if (editingReviewId) {
        const res = await updateProductReview(authToken, editingReviewId, {
          rating,
          title: trimmedTitle,
          comment: trimmedComment,
        });
        setAverageRating(res.averageRating);
        setReviewCount(res.reviewCount);
        onSummaryUpdated?.(res.averageRating, res.reviewCount);
        pushToast({ variant: 'success', title: 'Review updated' });
        cancelEdit();
      } else {
        const res = await submitProductReview(authToken, productIdOrSlug, {
          rating,
          title: trimmedTitle,
          comment: trimmedComment,
        });
        setAverageRating(res.averageRating);
        setReviewCount(res.reviewCount);
        onSummaryUpdated?.(res.averageRating, res.reviewCount);
        pushToast({ variant: 'success', title: 'Verified-purchase review published' });
        setTitle('');
        setComment('');
        setRating(5);
        setPage(1);
      }

      await Promise.all([loadReviews(1), loadEligibility()]);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not submit your review.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(reviewId: string) {
    if (!authToken) return;
    setSubmitting(true);
    try {
      const res = await deleteProductReview(authToken, reviewId);
      setAverageRating(res.averageRating);
      setReviewCount(res.reviewCount);
      onSummaryUpdated?.(res.averageRating, res.reviewCount);
      setConfirmDeleteId(null);
      if (editingReviewId === reviewId) {
        cancelEdit();
      }
      pushToast({ variant: 'info', title: 'Review deleted' });
      await Promise.all([loadReviews(1), loadEligibility()]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not delete review',
        message: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const displayedRating = liveApi ? averageRating : fallbackRating;
  const displayedCount = liveApi ? reviewCount : fallbackReviewCount;
  const displayedReviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
    verifiedPurchase: boolean;
    dateLabel: string;
    raw?: ProductReviewDto;
  }> = liveApi
    ? reviews.map((rev) => ({
        id: rev.id,
        authorName: rev.authorName,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        verifiedPurchase: rev.verifiedPurchase,
        dateLabel: new Date(rev.createdAt).toLocaleDateString(),
        raw: rev,
      }))
    : fallbackReviews.map((rev) => ({
        id: rev.id,
        authorName: rev.author,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        verifiedPurchase: rev.verifiedPurchase,
        dateLabel: rev.date,
      }));

  const showForm =
    liveApi &&
    Boolean(authToken) &&
    (Boolean(editingReviewId) || eligibility?.eligible === true);

  return (
    <Card padding="md" className="nc-pdp-reviews-card">
      <div className="nc-pdp-reviews-head">
        <h2 className="nc-pdp-subhead">Verified Buyer Reviews</h2>
        <RatingSummary rating={displayedRating} reviewCount={displayedCount} />
      </div>

      {liveApi && !authToken && (
        <div className="nc-reviews-gate-box">
          <p className="nc-reviews-gate-title">Have you purchased this item?</p>
          <p className="nc-reviews-gate-desc">
            Sign in to verify your delivered order and leave a verified-purchase review.
          </p>
          <div>
            <Button type="button" size="sm" variant="secondary" onClick={openAuthModal}>
              Sign In to Review
            </Button>
          </div>
        </div>
      )}

      {liveApi && authToken && !eligibilityLoading && eligibility && !eligibility.eligible && !editingReviewId && (
        <div className="nc-reviews-gate-box" role="status">
          <p className="nc-reviews-gate-title">
            {eligibility.reason === 'ALREADY_REVIEWED'
              ? 'You have already reviewed this product'
              : eligibility.reason === 'NOT_DELIVERED'
                ? 'Review available after delivery'
                : 'Verified purchase required'}
          </p>
          <p className="nc-reviews-gate-desc">
            {eligibility.reason === 'ALREADY_REVIEWED'
              ? 'You can edit or remove your existing review below.'
              : eligibility.reason === 'NOT_DELIVERED'
                ? 'You can submit a verified-purchase review once your order reaches Delivered status.'
                : 'Only customers with a delivered purchase of this product can submit a review.'}
          </p>
        </div>
      )}

      {showForm && (
        <form className="nc-review-form" onSubmit={(e) => void handleSubmit(e)}>
          <p className="nc-reviews-gate-title">
            {editingReviewId ? 'Edit Your Review' : 'Write a Verified-Purchase Review'}
          </p>

          <div>
            <span className="nc-reviews-gate-desc" style={{ display: 'block', marginBottom: '6px' }}>
              Rating
            </span>
            <div className="nc-star-picker" role="group" aria-label="Select star rating">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  className={`nc-star-btn ${starVal <= rating ? 'is-active' : ''}`}
                  aria-label={`${starVal} star${starVal > 1 ? 's' : ''}`}
                  aria-pressed={starVal === rating}
                  onClick={() => setRating(starVal)}
                >
                  <Star
                    size={16}
                    fill={starVal <= rating ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Review Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Summarize your experience"
            required
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor={`${formId}-comment`} className="nc-reviews-gate-title">
              Review Details
            </label>
            <textarea
              id={`${formId}-comment`}
              className="nc-review-textarea"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share build quality, ergonomics, or sound/finish impressions (min 10 characters)"
              maxLength={1200}
              required
            />
          </div>

          {formError && (
            <p className="nc-review-error" role="alert">
              {formError}
            </p>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <Button type="submit" size="sm" variant="primary" loading={submitting}>
              {editingReviewId ? 'Save Review Changes' : 'Submit Review'}
            </Button>
            {editingReviewId && (
              <Button type="button" size="sm" variant="ghost" onClick={cancelEdit}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}

      {loading ? (
        <p className="nc-pdp-muted" role="status" aria-live="polite">
          Loading verified reviews...
        </p>
      ) : loadError ? (
        <ErrorBanner onRetry={() => void loadReviews(page)} />
      ) : displayedReviews.length === 0 ? (
        <p className="nc-pdp-muted">
          No verified-purchase reviews yet. Reviews appear here once delivered orders are reviewed.
        </p>
      ) : (
        <>
          <ul className="nc-reviews-list">
            {displayedReviews.map((rev) => {
              const isOwn =
                Boolean(rev.raw) &&
                eligibility?.existingReview?.id === rev.id;

              return (
                <li key={rev.id} className="nc-review-item">
                  <div className="nc-review-top">
                    <strong>{rev.title}</strong>
                    <RatingSummary rating={rev.rating} compact />
                  </div>
                  <p className="nc-review-body">{rev.comment}</p>
                  <div className="nc-review-meta">
                    <span>{rev.authorName}</span>
                    <span>&bull;</span>
                    <span>{rev.dateLabel}</span>
                    {rev.verifiedPurchase && (
                      <span className="nc-review-verified">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        Verified Purchase
                      </span>
                    )}
                  </div>

                  {isOwn && rev.raw && (
                    <div className="nc-review-owner-actions">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => startEdit(rev.raw!)}
                      >
                        Edit Review
                      </Button>
                      {confirmDeleteId === rev.id ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            loading={submitting}
                            onClick={() => void handleDelete(rev.id)}
                          >
                            Confirm Delete
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(rev.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {liveApi && totalPages > 1 && (
            <div style={{ marginTop: '16px' }}>
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}
    </Card>
  );
}
