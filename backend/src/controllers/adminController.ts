import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Review, type ReviewStatus } from '../models/Review.js';
import { SellerProfile } from '../models/SellerProfile.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { maskEmail } from '../utils/privacy.js';
import { recalculateProductRating } from './reviewController.js';

export async function getAdminOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [
      totalUsers,
      pendingSellers,
      approvedSellers,
      rejectedSellers,
      activeProducts,
      draftProducts,
      archivedProducts,
      totalOrders,
      totalAuditLogs,
    ] = await Promise.all([
      User.countDocuments(),
      SellerProfile.countDocuments({ status: 'pending' }),
      SellerProfile.countDocuments({ status: 'approved' }),
      SellerProfile.countDocuments({ status: 'rejected' }),
      Product.countDocuments({ status: 'active' }),
      Product.countDocuments({ status: 'draft' }),
      Product.countDocuments({ status: 'archived' }),
      Order.countDocuments(),
      AuditLog.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        sellers: {
          pending: pendingSellers,
          approved: approvedSellers,
          rejected: rejectedSellers,
        },
        products: {
          active: activeProducts,
          draft: draftProducts,
          archived: archivedProducts,
        },
        totalOrders,
        totalAuditLogs,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listSellerApplications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const statusFilter = req.query.status as string | undefined;
    const filter: Record<string, unknown> = {};
    if (statusFilter && statusFilter !== 'all') {
      filter.status = statusFilter;
    }

    const applications = await SellerProfile.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: applications,
      meta: { total: applications.length },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSellerApplicationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid application identifier format', 'INVALID_ID');
    }

    const application = await SellerProfile.findById(id)
      .populate('userId', 'name email role')
      .lean();
    if (!application) {
      throw new AppError(
        404,
        'Seller application not found',
        'APPLICATION_NOT_FOUND'
      );
    }

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewSellerApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUser = req.user!;
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid application identifier format', 'INVALID_ID');
    }

    const { status, rejectionReason } = req.body as {
      status: 'approved' | 'rejected';
      rejectionReason?: string;
    };

    const application = await SellerProfile.findById(id);
    if (!application) {
      throw new AppError(
        404,
        'Seller application not found',
        'APPLICATION_NOT_FOUND'
      );
    }

    if (application.status === status) {
      throw new AppError(
        400,
        `Seller application is already ${status}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const previousStatus = application.status;
    application.status = status;
    application.rejectionReason =
      status === 'rejected' ? rejectionReason?.trim() || 'Does not meet marketplace criteria' : undefined;
    application.reviewedBy = new mongoose.Types.ObjectId(adminUser.id);
    application.reviewedAt = new Date();
    await application.save();

    await User.findByIdAndUpdate(application.userId, {
      $set: { role: status === 'approved' ? 'seller_approved' : 'customer' },
    });

    await recordAuditLog({
      actor: adminUser,
      action:
        status === 'approved'
          ? 'SELLER_APPLICATION_APPROVED'
          : 'SELLER_APPLICATION_REJECTED',
      entityType: 'SellerProfile',
      entityId: String(application._id),
      metadata: {
        storeName: application.storeName,
        previousStatus,
        newStatus: status,
      },
    });

    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (err) {
    next(err);
  }
}

export async function listAdminProducts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { status, page, limit } = req.query as unknown as {
      status?: 'all' | 'active' | 'draft' | 'archived';
      page: number;
      limit: number;
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    const skip = (page - 1) * limit;
    const [products, total] = await Promise.all([
      Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: products,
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

export async function moderateProductStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUser = req.user!;
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
    }

    const { status, reason } = req.body as {
      status: 'active' | 'draft' | 'archived';
      reason?: string;
    };

    const product = await Product.findById(id);
    if (!product) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    const previousStatus = product.status;
    product.status = status;
    await product.save();

    await recordAuditLog({
      actor: adminUser,
      action: 'PRODUCT_STATUS_MODERATED',
      entityType: 'Product',
      entityId: String(product._id),
      metadata: {
        slug: product.slug,
        previousStatus,
        newStatus: status,
        ...(reason ? { reason: reason.trim() } : {}),
      },
    });

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listAdminUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      status,
      q,
    } = req.query as unknown as {
      page?: number;
      limit?: number;
      role?: 'all' | 'customer' | 'seller_pending' | 'seller_approved' | 'admin';
      status?: 'all' | 'active' | 'disabled';
      q?: string;
    };

    const filter: Record<string, unknown> = {};
    if (role && role !== 'all') {
      filter.role = role;
    }
    if (status === 'active') {
      filter.isActive = true;
    } else if (status === 'disabled') {
      filter.isActive = false;
    }
    if (q && q.trim().length > 0) {
      const pattern = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name email role isActive createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      })),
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

export async function updateAdminUserStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUser = req.user!;
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid user identifier format', 'INVALID_ID');
    }

    const { isActive } = req.body as { isActive: boolean };

    if (id === adminUser.id && !isActive) {
      throw new AppError(
        400,
        'Administrators cannot disable their own account',
        'SELF_DISABLE_FORBIDDEN'
      );
    }

    const target = await User.findById(id);
    if (!target) {
      throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    }

    const previousActive = target.isActive;
    target.isActive = isActive;
    if (!isActive) {
      target.tokenVersion = (target.tokenVersion ?? 0) + 1;
    }
    await target.save();

    await recordAuditLog({
      actor: adminUser,
      action: isActive ? 'ADMIN_USER_ENABLED' : 'ADMIN_USER_DISABLED',
      entityType: 'User',
      entityId: String(target._id),
      metadata: {
        targetEmailMasked: maskEmail(target.email),
        previousActive,
        newActive: isActive,
      },
    });

    res.status(200).json({
      success: true,
      data: {
        id: String(target._id),
        name: target.name,
        email: target.email,
        role: target.role,
        isActive: target.isActive,
        createdAt: target.createdAt,
        updatedAt: target.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAdminOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      page = 1,
      limit = 10,
      status,
    } = req.query as unknown as {
      page?: number;
      limit?: number;
      status?: 'all' | 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: orders.map((order) => {
        const customer = order.userId as unknown as {
          _id?: unknown;
          name?: string;
          email?: string;
        } | null;

        return {
          id: String(order._id),
          orderNumber: order.orderNumber,
          createdAt: order.createdAt,
          status: order.status,
          paymentMode: order.paymentMode,
          currency: order.currency,
          subtotalUsd: order.subtotalUsd,
          shippingUsd: order.shippingUsd,
          totalUsd: order.totalUsd,
          customer: customer && typeof customer === 'object'
            ? {
                id: String(customer._id ?? ''),
                name: customer.name ?? order.shippingAddress.fullName,
                email: customer.email ?? '',
              }
            : {
                id: String(order.userId ?? ''),
                name: order.shippingAddress.fullName,
                email: '',
              },
          shippingDestination: {
            fullName: order.shippingAddress.fullName,
            city: order.shippingAddress.city,
            country: order.shippingAddress.country,
          },
          items: order.items.map((item) => ({
            productId: String(item.productId),
            slug: item.slug,
            title: item.title,
            sellerName: item.sellerName,
            unitPriceUsd: item.unitPriceUsd,
            quantity: item.quantity,
            lineStatus: item.lineStatus ?? order.status,
            variant: item.variant,
            imageUrl: item.imageUrl,
          })),
        };
      }),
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

export async function getAdminOrderById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid order identifier format', 'INVALID_ID');
    }

    const order = await Order.findById(id).populate('userId', 'name email').lean();
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const customer = order.userId as unknown as {
      _id?: unknown;
      name?: string;
      email?: string;
    } | null;

    res.status(200).json({
      success: true,
      data: {
        id: String(order._id),
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        status: order.status,
        paymentMode: order.paymentMode,
        currency: order.currency,
        subtotalUsd: order.subtotalUsd,
        shippingUsd: order.shippingUsd,
        totalUsd: order.totalUsd,
        customer: customer && typeof customer === 'object'
          ? {
              id: String(customer._id ?? ''),
              name: customer.name ?? order.shippingAddress.fullName,
              email: customer.email ?? '',
            }
          : {
              id: String(order.userId ?? ''),
              name: order.shippingAddress.fullName,
              email: '',
            },
        shippingDestination: {
          fullName: order.shippingAddress.fullName,
          city: order.shippingAddress.city,
          country: order.shippingAddress.country,
        },
        items: order.items.map((item) => ({
          productId: String(item.productId),
          slug: item.slug,
          title: item.title,
          sellerName: item.sellerName,
          unitPriceUsd: item.unitPriceUsd,
          quantity: item.quantity,
          lineStatus: item.lineStatus ?? order.status,
          variant: item.variant,
          imageUrl: item.imageUrl,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { page, limit } = req.query as unknown as {
      page: number;
      limit: number;
    };
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: logs,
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

interface PopulatedReviewProduct {
  _id?: unknown;
  title?: string;
  slug?: string;
  rating?: number;
  reviewCount?: number;
}

function formatAdminReview(review: {
  _id: unknown;
  productId: unknown;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}) {
  const populated =
    review.productId && typeof review.productId === 'object' && '_id' in review.productId
      ? (review.productId as PopulatedReviewProduct)
      : null;

  return {
    id: String(review._id),
    product: populated
      ? {
          id: String(populated._id ?? ''),
          title: populated.title ?? 'Catalog Product',
          slug: populated.slug ?? '',
          rating: populated.rating ?? 0,
          reviewCount: populated.reviewCount ?? 0,
        }
      : {
          id: String(review.productId ?? ''),
          title: 'Catalog Product',
          slug: '',
          rating: 0,
          reviewCount: 0,
        },
    authorName: review.authorName,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    verifiedPurchase: review.verifiedPurchase,
    status: review.status,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export async function listAdminReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      rating,
    } = req.query as unknown as {
      page?: number;
      limit?: number;
      status?: 'all' | ReviewStatus;
      rating?: number;
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (rating !== undefined) {
      filter.rating = rating;
    }

    const skip = (page - 1) * limit;
    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .select('productId authorName rating title comment verifiedPurchase status createdAt updatedAt')
        .populate('productId', 'title slug rating reviewCount')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: reviews.map((review) => formatAdminReview(review)),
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

export async function moderateReviewStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUser = req.user!;
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid review identifier format', 'INVALID_ID');
    }

    const { status, reason } = req.body as {
      status: ReviewStatus;
      reason?: string;
    };

    const review = await Review.findById(id);
    if (!review) {
      throw new AppError(404, 'Review not found', 'REVIEW_NOT_FOUND');
    }

    const previousStatus = review.status;
    const changed = previousStatus !== status;

    if (changed) {
      review.status = status;
      await review.save();
    }

    // Always recalculate product rating/count so product aggregate remains consistent.
    const summary = await recalculateProductRating(review.productId);

    if (changed) {
      const sanitizedReason = reason?.trim();
      await recordAuditLog({
        actor: adminUser,
        action: 'ADMIN_REVIEW_MODERATED',
        entityType: 'Review',
        entityId: String(review._id),
        metadata: {
          productId: String(review.productId),
          previousStatus,
          newStatus: status,
          ...(sanitizedReason ? { reason: sanitizedReason } : {}),
        },
      });
    }

    await review.populate('productId', 'title slug rating reviewCount');

    res.status(200).json({
      success: true,
      data: formatAdminReview(review),
      meta: {
        ...summary,
        unchanged: !changed,
      },
    });
  } catch (err) {
    next(err);
  }
}
