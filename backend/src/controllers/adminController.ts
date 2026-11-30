import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { SellerProfile } from '../models/SellerProfile.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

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
