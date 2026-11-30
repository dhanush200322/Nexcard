import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as reviewApi from '../../services/reviewApi';
import { ProductReviewsSection } from './ProductReviewsSection';

const openAuthModalMock = vi.fn();
const pushToastMock = vi.fn();

let mockAuthToken: string | null = null;

vi.mock('../../context/useMarketplace', () => ({
  useMarketplace: () => ({
    authToken: mockAuthToken,
    openAuthModal: openAuthModalMock,
    pushToast: pushToastMock,
  }),
}));

vi.mock('../../services/reviewApi', async () => {
  const actual = await vi.importActual<typeof import('../../services/reviewApi')>(
    '../../services/reviewApi'
  );
  return {
    ...actual,
    fetchProductReviews: vi.fn(),
    fetchReviewEligibility: vi.fn(),
    submitProductReview: vi.fn(),
  };
});

const SAMPLE_REVIEW = {
  id: 'rev-1',
  productId: 'prod-1',
  userId: 'u-1',
  authorName: 'Alex Buyer',
  rating: 5,
  title: 'Outstanding studio clarity',
  comment: 'Clean acoustic separation and comfortable pads for long sessions.',
  verifiedPurchase: true,
  createdAt: '2026-01-15T12:00:00.000Z',
  updatedAt: '2026-01-15T12:00:00.000Z',
};

describe('ProductReviewsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthToken = null;
    vi.mocked(reviewApi.fetchProductReviews).mockResolvedValue({
      items: [SAMPLE_REVIEW],
      averageRating: 5,
      reviewCount: 1,
      pagination: {
        page: 1,
        limit: 5,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  });

  it('renders guest sign-in prompt, verified badge, and rating summary', async () => {
    render(<ProductReviewsSection productIdOrSlug="studio-wireless-headphones" liveApi />);

    expect(await screen.findByText('Outstanding studio clarity')).toBeInTheDocument();
    expect(screen.getByText('Verified Purchase')).toBeInTheDocument();
    expect(screen.getByLabelText('Rated 5.0 out of 5 from 1 reviews')).toBeInTheDocument();
    expect(screen.getByText('(1)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign In to Review' }));
    expect(openAuthModalMock).toHaveBeenCalledTimes(1);
  });

  it('shows ineligible message when authenticated customer has not received a delivered order', async () => {
    mockAuthToken = 'cust-token';
    vi.mocked(reviewApi.fetchReviewEligibility).mockResolvedValue({
      eligible: false,
      reason: 'NOT_DELIVERED',
      existingReview: null,
    });

    render(<ProductReviewsSection productIdOrSlug="studio-wireless-headphones" liveApi />);

    expect(await screen.findByText('Review available after delivery')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Review' })).not.toBeInTheDocument();
  });

  it('renders review form for eligible customer, validates input, and submits review', async () => {
    mockAuthToken = 'cust-token';
    vi.mocked(reviewApi.fetchReviewEligibility).mockResolvedValue({
      eligible: true,
      reason: 'ELIGIBLE',
      existingReview: null,
    });
    vi.mocked(reviewApi.submitProductReview).mockResolvedValue({
      review: SAMPLE_REVIEW,
      averageRating: 5,
      reviewCount: 1,
    });

    render(<ProductReviewsSection productIdOrSlug="studio-wireless-headphones" liveApi />);

    expect(
      await screen.findByText('Write a Verified-Purchase Review')
    ).toBeInTheDocument();

    // Validation on short title
    fireEvent.change(screen.getByLabelText(/Review Title/i), { target: { value: 'Ok' } });
    fireEvent.change(screen.getByLabelText(/Review Details/i), {
      target: { value: 'Enough characters for comment body.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));
    expect(
      await screen.findByText('Review title must be between 3 and 120 characters.')
    ).toBeInTheDocument();

    // Submit valid review
    fireEvent.change(screen.getByLabelText(/Review Title/i), {
      target: { value: 'Balanced studio sound' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Review' }));

    await waitFor(() =>
      expect(reviewApi.submitProductReview).toHaveBeenCalledWith(
        'cust-token',
        'studio-wireless-headphones',
        expect.objectContaining({
          rating: 5,
          title: 'Balanced studio sound',
        })
      )
    );
  });

  it('renders empty and error states with retry recovery', async () => {
    vi.mocked(reviewApi.fetchProductReviews).mockRejectedValueOnce(new Error('Network error'));

    render(<ProductReviewsSection productIdOrSlug="studio-wireless-headphones" liveApi />);

    const retryBtn = await screen.findByRole('button', { name: /retry/i });
    vi.mocked(reviewApi.fetchProductReviews).mockResolvedValueOnce({
      items: [],
      averageRating: 0,
      reviewCount: 0,
      pagination: {
        page: 1,
        limit: 5,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    fireEvent.click(retryBtn);

    expect(
      await screen.findByText(/No verified-purchase reviews yet/i)
    ).toBeInTheDocument();
  });
});
