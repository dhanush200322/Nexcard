import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Order, type IOrder } from '../models/Order.js';
import { Product, type IProduct } from '../models/Product.js';
import { Review, type IReview } from '../models/Review.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

const SLUG_OR_ID_PATTERN = /^[a-zA-Z0-9-]+$/;

async function resolveActiveProduct(rawIdentifier: string): Promise<IProduct> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed || !SLUG_OR_ID_PATTERN.test(trimmed)) {
    throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
  }

  const query = mongoose.isValidObjectId(trimmed)
    ? { _id: trimmed, status: 'active' }
    : { slug: trimmed.toLowerCase(), status: 'active' };

  const product = await Product.findOne(query);
  if (!product) {
    throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
  }
  return product;
}

function formatReview(review: {
  _id: unknown;
  productId: unknown;
  userId: unknown;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(review._id),
    productId: String(review.productId),
    userId: String(review.userId),
    authorName: review.authorName,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    verifiedPurchase: review.verifiedPurchase,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export async function recalculateProductRating(
  productId: mongoose.Types.ObjectId
): Promise<{ averageRating: number; reviewCount: number }> {
  const stats = await Review.aggregate<{
    _id: mongoose.Types.ObjectId;
    avgRating: number;
    count: number;
  }>([
    { $match: { productId, status: 'published' } },
    {
      $group: {
        _id: '$productId',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const averageRating =
    stats.length > 0 ? Number(stats[0].avgRating.toFixed(1)) : 0;
  const reviewCount = stats.length > 0 ? stats[0].count : 0;

  await Product.findByIdAndUpdate(productId, {
    $set: {
      rating: averageRating,
      reviewCount,
    },
  });

  return { averageRating, reviewCount };
}

async function evaluatePurchaseEligibility(
  userId: string,
  productObjectId: mongoose.Types.ObjectId
): Promise<{
  eligible: boolean;
  reason: 'ELIGIBLE' | 'ALREADY_REVIEWED' | 'NOT_DELIVERED' | 'NO_PURCHASE';
  eligibleOrder?: IOrder;
  existingReview?: IReview | null;
}> {
  const existingReview = await Review.findOne({
    userId,
    productId: productObjectId,
  });
  if (existingReview) {
    return {
      eligible: false,
      reason: 'ALREADY_REVIEWED',
      existingReview,
    };
  }

  const orders = await Order.find({
    userId,
    'items.productId': productObjectId,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (orders.length === 0) {
    return { eligible: false, reason: 'NO_PURCHASE' };
  }

  const deliveredOrder = orders.find((order) =>
    order.items.some(
      (item) =>
        String(item.productId) === String(productObjectId) &&
        (item.lineStatus ?? order.status) === 'Delivered'
    )
  );

  if (!deliveredOrder) {
    return { eligible: false, reason: 'NOT_DELIVERED' };
  }

  return {
    eligible: true,
    reason: 'ELIGIBLE',
    eligibleOrder: deliveredOrder as unknown as IOrder,
  };
}

export async function listProductReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const product = await resolveActiveProduct(String(req.params.productId ?? ''));
    const query = req.query as { page?: number; limit?: number };
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 5);
    const skip = (page - 1) * limit;

    const filter = { productId: product._id, status: 'published' as const };

    const [reviews, total, stats] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Review.countDocuments(filter),
      Review.aggregate<{ avgRating: number; count: number }>([
        { $match: filter },
        {
          $group: {
            _id: '$productId',
            avgRating: { $avg: '$rating' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const averageRating =
      stats.length > 0 ? Number(stats[0].avgRating.toFixed(1)) : product.rating;
    const reviewCount = stats.length > 0 ? stats[0].count : 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: reviews.map(formatReview),
      meta: {
        averageRating,
        reviewCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getReviewEligibility(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const product = await resolveActiveProduct(String(req.params.productId ?? ''));
    const result = await evaluatePurchaseEligibility(
      req.user!.id,
      product._id as mongoose.Types.ObjectId
    );

    res.status(200).json({
      success: true,
      data: {
        eligible: result.eligible,
        reason: result.reason,
        existingReview: result.existingReview
          ? formatReview(result.existingReview)
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createProductReview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const product = await resolveActiveProduct(String(req.params.productId ?? ''));
    const productObjectId = product._id as mongoose.Types.ObjectId;
    const { rating, title, comment } = req.body as {
      rating: number;
      title: string;
      comment: string;
    };

    const eligibility = await evaluatePurchaseEligibility(user.id, productObjectId);
    if (eligibility.reason === 'ALREADY_REVIEWED') {
      throw new AppError(
        409,
        'You have already submitted a review for this product',
        'REVIEW_ALREADY_EXISTS'
      );
    }

    if (!eligibility.eligible || !eligibility.eligibleOrder) {
      const msg =
        eligibility.reason === 'NOT_DELIVERED'
          ? 'You can review this product once your order has been delivered'
          : 'Only customers with a delivered purchase can review this product';
      throw new AppError(403, msg, 'REVIEW_ELIGIBILITY_REQUIRED');
    }

    let review: IReview;
    try {
      review = await Review.create({
        userId: user.id,
        productId: productObjectId,
        orderId: eligibility.eligibleOrder._id,
        authorName: user.name,
        rating,
        title: title.trim(),
        comment: comment.trim(),
        verifiedPurchase: true,
        status: 'published',
      });
    } catch (err) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        throw new AppError(
          409,
          'You have already submitted a review for this product',
          'REVIEW_ALREADY_EXISTS'
        );
      }
      throw err;
    }

    const summary = await recalculateProductRating(productObjectId);

    await recordAuditLog({
      actor: user,
      action: 'PRODUCT_REVIEW_CREATED',
      entityType: 'Product',
      entityId: String(product._id),
      metadata: {
        reviewId: String(review._id),
        rating: review.rating,
        orderId: String(eligibility.eligibleOrder._id),
      },
    });

    res.status(201).json({
      success: true,
      data: formatReview(review),
      meta: summary,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateOwnReview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const reviewId = String(req.params.reviewId ?? '').trim();
    if (!mongoose.isValidObjectId(reviewId)) {
      throw new AppError(400, 'Invalid review identifier format', 'INVALID_ID');
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      throw new AppError(404, 'Review not found', 'REVIEW_NOT_FOUND');
    }

    if (String(review.userId) !== user.id) {
      throw new AppError(
        403,
        'You do not have permission to modify another customer’s review',
        'FORBIDDEN_OWNERSHIP'
      );
    }

    const updates = req.body as Partial<{
      rating: number;
      title: string;
      comment: string;
    }>;

    if (updates.rating !== undefined) review.rating = updates.rating;
    if (updates.title !== undefined) review.title = updates.title.trim();
    if (updates.comment !== undefined) review.comment = updates.comment.trim();

    await review.save();
    const summary = await recalculateProductRating(review.productId);

    res.status(200).json({
      success: true,
      data: formatReview(review),
      meta: summary,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteOwnReview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const reviewId = String(req.params.reviewId ?? '').trim();
    if (!mongoose.isValidObjectId(reviewId)) {
      throw new AppError(400, 'Invalid review identifier format', 'INVALID_ID');
    }

    const review = await Review.findById(reviewId);
    if (!review) {
      throw new AppError(404, 'Review not found', 'REVIEW_NOT_FOUND');
    }

    if (String(review.userId) !== user.id) {
      throw new AppError(
        403,
        'You do not have permission to delete another customer’s review',
        'FORBIDDEN_OWNERSHIP'
      );
    }

    const productId = review.productId;
    await review.deleteOne();
    const summary = await recalculateProductRating(productId);

    res.status(200).json({
      success: true,
      data: { deletedReviewId: reviewId },
      meta: summary,
    });
  } catch (err) {
    next(err);
  }
}
