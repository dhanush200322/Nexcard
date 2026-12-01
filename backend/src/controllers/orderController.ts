import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Cart } from '../models/Cart.js';
import { Order, type CurrencyCode, type IOrder } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';

function formatOrder(order: IOrder | (Record<string, unknown> & { _id: unknown })) {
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
    shippingAddress: order.shippingAddress,
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          productId: String(item.productId),
          slug: item.slug,
          title: item.title,
          sellerName: item.sellerName,
          unitPriceUsd: item.unitPriceUsd,
          quantity: item.quantity,
          lineStatus: item.lineStatus ?? order.status,
          variant: item.variant,
          imageUrl: item.imageUrl,
        }))
      : [],
  };
}

function generateOrderNumber(): string {
  const suffix = crypto.randomInt(1000, 9999);
  const timePart = Date.now().toString().slice(-4);
  return `NC-DEMO-${timePart}${suffix}`;
}

export async function createDemoOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const {
      shippingAddress,
      currency = 'USD',
      idempotencyKey: bodyKey,
      directItem,
    } = req.body as {
      shippingAddress: {
        fullName: string;
        email: string;
        street: string;
        city: string;
        postalCode: string;
        country: string;
      };
      currency?: CurrencyCode;
      idempotencyKey?: string;
      directItem?: {
        productId: string;
        quantity: number;
        variant?: string;
      };
    };

    const headerKey = req.get('Idempotency-Key')?.trim();
    const idempotencyKey = headerKey || bodyKey?.trim() || undefined;

    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ userId, idempotencyKey }).lean();
      if (existingOrder) {
        res.status(200).json({
          success: true,
          data: formatOrder(existingOrder),
          meta: { idempotentReplay: true },
        });
        return;
      }
    }

    let cart: InstanceType<typeof Cart> | null = null;
    const orderItems = [];
    let subtotalUsd = 0;

    if (directItem) {
      const rawId = directItem.productId.trim();
      const productQuery = mongoose.isValidObjectId(rawId)
        ? { _id: rawId, status: 'active' }
        : { slug: rawId.toLowerCase(), status: 'active' };
      const live = await Product.findOne(productQuery).lean();
      if (!live) {
        throw new AppError(
          400,
          'Selected product is no longer available',
          'PRODUCT_UNAVAILABLE'
        );
      }
      if (live.stock < directItem.quantity) {
        throw new AppError(
          400,
          `Insufficient stock for "${live.title}" (available: ${live.stock})`,
          'INSUFFICIENT_STOCK'
        );
      }

      subtotalUsd = live.priceUsd * directItem.quantity;
      orderItems.push({
        productId: live._id as mongoose.Types.ObjectId,
        sellerId: live.sellerId,
        slug: live.slug,
        title: live.title,
        sellerName: live.sellerName,
        unitPriceUsd: live.priceUsd,
        quantity: directItem.quantity,
        lineStatus: 'Placed' as const,
        variant: directItem.variant?.trim() || undefined,
        imageUrl: live.imageUrl,
      });
    } else {
      cart = await Cart.findOne({ userId });
      if (!cart || cart.items.length === 0) {
        throw new AppError(
          400,
          'Cannot place a demo order with an empty cart',
          'EMPTY_CART'
        );
      }

      const productIds = cart.items.map((item) => item.productId);
      const liveProducts = await Product.find({
        _id: { $in: productIds },
        status: 'active',
      }).lean();
      const productMap = new Map(liveProducts.map((p) => [String(p._id), p]));

      for (const cartItem of cart.items) {
        const live = productMap.get(String(cartItem.productId));
        if (!live) {
          throw new AppError(
            400,
            `Product "${cartItem.title}" is no longer available`,
            'PRODUCT_UNAVAILABLE'
          );
        }
        if (live.stock < cartItem.quantity) {
          throw new AppError(
            400,
            `Insufficient stock for "${live.title}" (available: ${live.stock})`,
            'INSUFFICIENT_STOCK'
          );
        }

        subtotalUsd += live.priceUsd * cartItem.quantity;
        orderItems.push({
          productId: live._id as mongoose.Types.ObjectId,
          sellerId: live.sellerId,
          slug: live.slug,
          title: live.title,
          sellerName: live.sellerName,
          unitPriceUsd: live.priceUsd,
          quantity: cartItem.quantity,
          lineStatus: 'Placed' as const,
          variant: cartItem.variant,
          imageUrl: live.imageUrl,
        });
      }
    }

    subtotalUsd = Number(subtotalUsd.toFixed(2));
    const shippingUsd = 0;
    const totalUsd = subtotalUsd;

    let order;
    try {
      order = await Order.create({
        userId,
        orderNumber: generateOrderNumber(),
        ...(idempotencyKey ? { idempotencyKey } : {}),
        status: 'Placed',
        paymentMode: 'DEMO_UNPAID',
        currency,
        subtotalUsd,
        shippingUsd,
        totalUsd,
        shippingAddress: {
          fullName: shippingAddress.fullName.trim(),
          email: shippingAddress.email.trim(),
          street: shippingAddress.street.trim(),
          city: shippingAddress.city.trim(),
          postalCode: shippingAddress.postalCode.trim(),
          country: shippingAddress.country.trim(),
        },
        items: orderItems,
      });
    } catch (createErr: unknown) {
      if (
        idempotencyKey &&
        typeof createErr === 'object' &&
        createErr !== null &&
        'code' in createErr &&
        (createErr as { code?: number }).code === 11000
      ) {
        const existingOrder = await Order.findOne({ userId, idempotencyKey }).lean();
        if (existingOrder) {
          res.status(200).json({
            success: true,
            data: formatOrder(existingOrder),
            meta: { idempotentReplay: true },
          });
          return;
        }
      }
      throw createErr;
    }

    if (cart) {
      cart.items = [];
      await cart.save();
    }

    res.status(201).json({
      success: true,
      data: formatOrder(order),
    });
  } catch (err) {
    next(err);
  }
}

export async function listOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { page, limit } = req.query as unknown as {
      page: number;
      limit: number;
    };

    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
      Order.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments({ userId }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: orders.map((o) => formatOrder(o)),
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

export async function getOrderById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id ?? '').trim();

    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid order identifier format', 'INVALID_ID');
    }

    const order = await Order.findOne({ _id: id, userId }).lean();
    if (!order) {
      throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    res.status(200).json({
      success: true,
      data: formatOrder(order),
    });
  } catch (err) {
    next(err);
  }
}
