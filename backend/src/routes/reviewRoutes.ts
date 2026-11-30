import { Router } from 'express';
import { z } from 'zod';
import {
  createProductReview,
  deleteOwnReview,
  getReviewEligibility,
  listProductReviews,
  updateOwnReview,
} from '../controllers/reviewController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const reviewRouter = Router();

const productParamSchema = z.object({
  productId: z.string().trim().min(1).max(120),
});

const reviewParamSchema = z.object({
  reviewId: z.string().trim().min(1).max(120),
});

const listReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

const createReviewBodySchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().min(3).max(120),
    comment: z.string().trim().min(10).max(1200),
  })
  .strict();

const updateReviewBodySchema = z
  .object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    title: z.string().trim().min(3).max(120).optional(),
    comment: z.string().trim().min(10).max(1200).optional(),
  })
  .strict();

reviewRouter.get(
  '/products/:productId/reviews',
  validateRequest({ params: productParamSchema, query: listReviewsQuerySchema }),
  listProductReviews
);

reviewRouter.get(
  '/products/:productId/reviews/eligibility',
  requireAuth,
  validateRequest({ params: productParamSchema }),
  getReviewEligibility
);

reviewRouter.post(
  '/products/:productId/reviews',
  requireAuth,
  validateRequest({ params: productParamSchema, body: createReviewBodySchema }),
  createProductReview
);

reviewRouter.patch(
  '/reviews/:reviewId',
  requireAuth,
  validateRequest({ params: reviewParamSchema, body: updateReviewBodySchema }),
  updateOwnReview
);

reviewRouter.delete(
  '/reviews/:reviewId',
  requireAuth,
  validateRequest({ params: reviewParamSchema }),
  deleteOwnReview
);
