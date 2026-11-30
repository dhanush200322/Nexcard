import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Order, type OrderStatus } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { SellerProfile } from '../models/SellerProfile.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { createAndEmitNotification } from '../utils/notifications.js';

const VALID_LINE_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Placed: ['Confirmed'],
  Confirmed: ['Shipped'],
  Shipped: ['Delivered'],
  Delivered: [],
};

const ORDER_STATUS_RANK: Record<OrderStatus, number> = {
  Placed: 0,
  Confirmed: 1,
  Shipped: 2,
  Delivered: 3,
};

function computeAggregateOrderStatus(
  items: Array<{ lineStatus?: OrderStatus }>,
  fallback: OrderStatus
): OrderStatus {
  if (items.length === 0) return fallback;
  let minRank = ORDER_STATUS_RANK.Delivered;
  let result: OrderStatus = 'Delivered';
  for (const item of items) {
    const st: OrderStatus = item.lineStatus ?? fallback;
    const rank = ORDER_STATUS_RANK[st] ?? 0;
    if (rank < minRank) {
      minRank = rank;
      result = st;
    }
  }
  return result;
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'nexcart-item';
}

export async function applyForSeller(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    if (user.role === 'admin') {
      throw new AppError(
        400,
        'Admin accounts cannot submit a seller application',
        'INVALID_ROLE_ACTION'
      );
    }

    const { storeName, specialty, location, description } = req.body as {
      storeName: string;
      specialty: string;
      location: string;
      description?: string;
    };

    const existing = await SellerProfile.findOne({ userId: user.id });
    if (existing && (existing.status === 'pending' || existing.status === 'approved')) {
      throw new AppError(
        409,
        `Seller application is already ${existing.status}`,
        'SELLER_APPLICATION_EXISTS'
      );
    }

    let profile;
    if (existing && existing.status === 'rejected') {
      existing.storeName = storeName.trim();
      existing.specialty = specialty.trim();
      existing.location = location.trim();
      existing.description = description?.trim();
      existing.status = 'pending';
      existing.rejectionReason = undefined;
      existing.reviewedBy = undefined;
      existing.reviewedAt = undefined;
      profile = await existing.save();
    } else {
      profile = await SellerProfile.create({
        userId: user.id,
        storeName: storeName.trim(),
        specialty: specialty.trim(),
        location: location.trim(),
        description: description?.trim(),
        status: 'pending',
      });
    }

    await User.findByIdAndUpdate(user.id, { $set: { role: 'seller_pending' } });

    await recordAuditLog({
      actor: user,
      action: 'SELLER_APPLICATION_SUBMITTED',
      entityType: 'SellerProfile',
      entityId: String(profile._id),
      metadata: { storeName: profile.storeName, status: profile.status },
    });

    res.status(201).json({
      success: true,
      data: profile,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMySellerApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const profile = await SellerProfile.findOne({ userId: req.user!.id }).lean();
    res.status(200).json({
      success: true,
      data: profile,
    });
  } catch (err) {
    next(err);
  }
}

export async function getSellerDashboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sellerId = req.user!.id;
    const [products, orders] = await Promise.all([
      Product.find({ sellerId }).select('stock status').lean(),
      Order.find({ 'items.sellerId': sellerId }).select('items').lean(),
    ]);

    const totalProducts = products.length;
    const activeProducts = products.filter((p) => p.status === 'active').length;
    const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= 5).length;

    let assignedOrderLines = 0;
    let demoRevenueUsd = 0;
    for (const order of orders) {
      for (const item of order.items) {
        if (String(item.sellerId ?? '') === sellerId) {
          assignedOrderLines += 1;
          demoRevenueUsd += item.unitPriceUsd * item.quantity;
        }
      }
    }

    res.status(200).json({
      success: true,
      data: {
        sellerProfile: req.sellerProfile,
        metrics: {
          totalProducts,
          activeProducts,
          totalStockUnits,
          lowStockCount,
          assignedOrders: orders.length,
          assignedOrderLines,
          demoRevenueUsd: Number(demoRevenueUsd.toFixed(2)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listSellerProducts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as {
      page?: number;
      limit?: number;
      status?: 'all' | 'active' | 'draft' | 'archived';
    };

    const filter: Record<string, unknown> = { sellerId: req.user!.id };
    if (query.status && query.status !== 'all') {
      filter.status = query.status;
    }

    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 50);
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: products,
      meta: { total },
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

export async function createSellerProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const sellerProfile = req.sellerProfile!;
    const {
      title,
      categorySlug,
      priceUsd,
      stock,
      visualKind = 'tech',
      visualTag,
      description,
      variants = [],
      shippingNote,
      imageUrl,
      galleryUrls = [],
      status = 'active',
    } = req.body as {
      title: string;
      categorySlug: string;
      priceUsd: number;
      stock: number;
      visualKind?: 'headphones' | 'lamp' | 'pourover' | 'deskpad' | 'spotlight';
      visualTag: string;
      description?: string;
      variants?: string[];
      shippingNote?: string;
      imageUrl?: string;
      galleryUrls?: string[];
      status?: 'active' | 'draft';
    };

    const normalizedCategory = categorySlug.trim().toLowerCase();
    const categoryExists = await Category.findOne({
      slug: normalizedCategory,
      isActive: true,
    }).lean();
    if (!categoryExists) {
      throw new AppError(400, 'Selected category does not exist', 'INVALID_CATEGORY');
    }

    let slug = slugifyTitle(title);
    const existingSlug = await Product.findOne({ slug }).lean();
    if (existingSlug) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const mappedVisualKind =
      visualKind === ('tech' as unknown) ? 'lamp' : visualKind;

    const product = await Product.create({
      slug,
      title: title.trim(),
      sellerId: user.id,
      sellerName: sellerProfile.storeName,
      categorySlug: normalizedCategory,
      priceUsd,
      stock,
      visualKind: mappedVisualKind,
      visualTag: visualTag.trim().toUpperCase(),
      description: description?.trim(),
      variants,
      shippingNote: shippingNote?.trim(),
      ...(imageUrl ? { imageUrl: imageUrl.trim() } : {}),
      galleryUrls: galleryUrls.map((url) => url.trim()),
      status,
      featured: false,
      releaseOrder: Math.floor(Date.now() / 1000),
    });

    await recordAuditLog({
      actor: user,
      action: 'SELLER_PRODUCT_CREATED',
      entityType: 'Product',
      entityId: String(product._id),
      metadata: { slug: product.slug, status: product.status, priceUsd: product.priceUsd },
    });

    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSellerProduct(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
    }

    const product = await Product.findById(id);
    if (!product) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    if (!product.sellerId || String(product.sellerId) !== user.id) {
      throw new AppError(
        403,
        'You do not have permission to modify another seller’s product',
        'FORBIDDEN_OWNERSHIP'
      );
    }

    const updates = req.body as Partial<{
      title: string;
      categorySlug: string;
      priceUsd: number;
      stock: number;
      visualKind: 'headphones' | 'lamp' | 'pourover' | 'deskpad' | 'spotlight';
      visualTag: string;
      description: string;
      variants: string[];
      shippingNote: string;
      imageUrl: string | null;
      galleryUrls: string[];
      status: 'active' | 'draft' | 'archived';
    }>;

    if (updates.categorySlug !== undefined) {
      const cat = await Category.findOne({
        slug: updates.categorySlug.trim().toLowerCase(),
        isActive: true,
      }).lean();
      if (!cat) {
        throw new AppError(400, 'Selected category does not exist', 'INVALID_CATEGORY');
      }
      product.categorySlug = cat.slug;
    }

    if (updates.title !== undefined) product.title = updates.title.trim();
    if (updates.priceUsd !== undefined) product.priceUsd = updates.priceUsd;
    if (updates.stock !== undefined) product.stock = updates.stock;
    if (updates.visualKind !== undefined) product.visualKind = updates.visualKind;
    if (updates.visualTag !== undefined) product.visualTag = updates.visualTag.trim().toUpperCase();
    if (updates.description !== undefined) product.description = updates.description.trim();
    if (updates.variants !== undefined) product.variants = updates.variants;
    if (updates.shippingNote !== undefined) product.shippingNote = updates.shippingNote.trim();
    if (updates.imageUrl !== undefined) {
      product.imageUrl = updates.imageUrl ? updates.imageUrl.trim() : undefined;
    }
    if (updates.galleryUrls !== undefined) {
      product.galleryUrls = updates.galleryUrls.map((url) => url.trim());
    }
    if (updates.status !== undefined) product.status = updates.status;

    await product.save();

    await recordAuditLog({
      actor: user,
      action: 'SELLER_PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: String(product._id),
      metadata: { updatedFields: Object.keys(updates) },
    });

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}

export async function listSellerOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sellerId = req.user!.id;
    const orders = await Order.find({ 'items.sellerId': sellerId })
      .sort({ createdAt: -1 })
      .lean();

    const scopedOrders = orders.map((order) => {
      const ownItems = order.items
        .filter((item) => String(item.sellerId ?? '') === sellerId)
        .map((item) => ({
          productId: String(item.productId),
          slug: item.slug,
          title: item.title,
          unitPriceUsd: item.unitPriceUsd,
          quantity: item.quantity,
          lineStatus: item.lineStatus ?? order.status,
          variant: item.variant,
          imageUrl: item.imageUrl,
        }));

      const sellerSubtotalUsd = Number(
        ownItems
          .reduce((sum, item) => sum + item.unitPriceUsd * item.quantity, 0)
          .toFixed(2)
      );

      return {
        id: String(order._id),
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        paymentMode: order.paymentMode,
        currency: order.currency,
        orderStatus: order.status,
        shippingDestination: {
          city: order.shippingAddress.city,
          country: order.shippingAddress.country,
        },
        items: ownItems,
        sellerSubtotalUsd,
      };
    });

    res.status(200).json({
      success: true,
      data: scopedOrders,
      meta: { total: scopedOrders.length },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSellerOrderLineStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    const orderId = String(req.params.orderId ?? '').trim();
    const productId = String(req.params.productId ?? '').trim();
    const { status } = req.body as { status: OrderStatus };

    if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(productId)) {
      throw new AppError(400, 'Invalid identifier format', 'INVALID_ID');
    }

    const order = await Order.findById(orderId);
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const line = order.items.find(
      (item) =>
        String(item.productId) === productId &&
        String(item.sellerId ?? '') === user.id
    );

    if (!line) {
      throw new AppError(
        403,
        'Order line not found or not assigned to this seller',
        'FORBIDDEN_OWNERSHIP'
      );
    }

    const currentStatus: OrderStatus = line.lineStatus ?? order.status;
    if (!VALID_LINE_TRANSITIONS[currentStatus].includes(status)) {
      throw new AppError(
        400,
        `Invalid status transition from ${currentStatus} to ${status}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    line.lineStatus = status;
    order.status = computeAggregateOrderStatus(order.items, order.status);
    await order.save();

    await recordAuditLog({
      actor: user,
      action: 'SELLER_ORDER_LINE_UPDATED',
      entityType: 'Order',
      entityId: String(order._id),
      metadata: {
        orderNumber: order.orderNumber,
        productId,
        fromStatus: currentStatus,
        toStatus: status,
      },
    });

    await createAndEmitNotification({
      recipientId: String(order.userId),
      kind: 'order',
      title: `Order ${order.orderNumber} ${status}`,
      message: `${line.title} has been marked ${status} by ${line.sellerName} (Demo / Unpaid).`,
      entityType: 'Order',
      entityId: String(order._id),
      orderNumber: order.orderNumber,
      eventKey: `order:${String(order._id)}:product:${productId}:status:${status}`,
    });

    res.status(200).json({
      success: true,
      data: {
        orderId: String(order._id),
        orderNumber: order.orderNumber,
        productId,
        lineStatus: line.lineStatus,
        orderStatus: order.status,
      },
    });
  } catch (err) {
    next(err);
  }
}
