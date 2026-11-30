import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Cart, type ICart, type ICartItem } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';

const SLUG_OR_ID_PATTERN = /^[a-zA-Z0-9-]+$/;

async function resolveProductByIdentifier(rawId: string) {
  const trimmed = rawId.trim();
  if (!trimmed || !SLUG_OR_ID_PATTERN.test(trimmed)) {
    throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
  }

  const query = mongoose.isValidObjectId(trimmed)
    ? { _id: trimmed, status: 'active' }
    : { slug: trimmed.toLowerCase(), status: 'active' };

  const product = await Product.findOne(query).lean();
  if (!product) {
    throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
  }
  return product;
}

export interface CartReconciliationNotice {
  productId: string;
  title: string;
  type: 'price_changed' | 'stock_clamped' | 'removed_unavailable';
  message: string;
  previousPriceUsd?: number;
  newPriceUsd?: number;
  previousQuantity?: number;
  newQuantity?: number;
}

function formatCartPayload(
  items: ICartItem[],
  notices: CartReconciliationNotice[] = []
) {
  const formattedItems = items.map((item) => ({
    productId: String(item.productId),
    slug: item.slug,
    title: item.title,
    sellerName: item.sellerName,
    unitPriceUsd: item.unitPriceUsd,
    quantity: item.quantity,
    maxStock: item.maxStock,
    imageUrl: item.imageUrl,
    variant: item.variant,
  }));

  const itemCount = formattedItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalUsd = Number(
    formattedItems
      .reduce((sum, item) => sum + item.unitPriceUsd * item.quantity, 0)
      .toFixed(2)
  );

  return {
    items: formattedItems,
    itemCount,
    subtotalUsd,
    notices,
  };
}

async function reconcileCart(
  cart: ICart
): Promise<{ cart: ICart; notices: CartReconciliationNotice[] }> {
  if (cart.items.length === 0) return { cart, notices: [] };

  const productIds = cart.items.map((item) => item.productId);
  const liveProducts = await Product.find({
    _id: { $in: productIds },
    status: 'active',
  }).lean();

  const productMap = new Map(liveProducts.map((p) => [String(p._id), p]));
  let changed = false;
  const nextItems: ICartItem[] = [];
  const notices: CartReconciliationNotice[] = [];

  for (const item of cart.items) {
    const live = productMap.get(String(item.productId));
    if (!live || live.stock <= 0) {
      changed = true;
      notices.push({
        productId: String(item.productId),
        title: item.title,
        type: 'removed_unavailable',
        message: `${item.title} was removed from your cart because it is no longer available.`,
      });
      continue;
    }

    const clampedQty = Math.min(item.quantity, live.stock);
    if (clampedQty !== item.quantity) {
      changed = true;
      notices.push({
        productId: String(item.productId),
        title: live.title,
        type: 'stock_clamped',
        message: `${live.title} quantity was adjusted from ${item.quantity} to ${clampedQty} based on available stock.`,
        previousQuantity: item.quantity,
        newQuantity: clampedQty,
      });
    }

    if (item.unitPriceUsd !== live.priceUsd) {
      changed = true;
      notices.push({
        productId: String(item.productId),
        title: live.title,
        type: 'price_changed',
        message: `${live.title} price changed from $${item.unitPriceUsd.toFixed(2)} to $${live.priceUsd.toFixed(2)}.`,
        previousPriceUsd: item.unitPriceUsd,
        newPriceUsd: live.priceUsd,
      });
    }

    if (item.maxStock !== live.stock || item.title !== live.title) {
      changed = true;
    }

    nextItems.push({
      productId: item.productId,
      slug: live.slug,
      title: live.title,
      sellerName: live.sellerName,
      unitPriceUsd: live.priceUsd,
      quantity: clampedQty,
      maxStock: live.stock,
      imageUrl: live.imageUrl,
      variant: item.variant,
    });
  }

  if (changed) {
    cart.items = nextItems;
    await cart.save();
  }

  return { cart, notices };
}

export async function getCart(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      res.status(200).json({
        success: true,
        data: formatCartPayload([]),
      });
      return;
    }

    const { cart: reconciled, notices } = await reconcileCart(cart);
    res.status(200).json({
      success: true,
      data: formatCartPayload(reconciled.items, notices),
    });
  } catch (err) {
    next(err);
  }
}

export async function addCartItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { productId, quantity, variant } = req.body as {
      productId: string;
      quantity: number;
      variant?: string;
    };

    const product = await resolveProductByIdentifier(productId);
    if (product.stock <= 0) {
      throw new AppError(400, 'Product is currently out of stock', 'OUT_OF_STOCK');
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = new Cart({ userId, items: [] });
    }

    const normalizedVariant = variant?.trim() || product.variants?.[0];
    const existingIndex = cart.items.findIndex(
      (item) =>
        String(item.productId) === String(product._id) &&
        (item.variant ?? '') === (normalizedVariant ?? '')
    );

    const existingQty = existingIndex >= 0 ? cart.items[existingIndex].quantity : 0;
    const requestedTotal = existingQty + quantity;
    if (requestedTotal > product.stock) {
      throw new AppError(
        400,
        `Requested quantity exceeds available stock (${product.stock})`,
        'INSUFFICIENT_STOCK'
      );
    }

    if (existingIndex >= 0) {
      cart.items[existingIndex].quantity = requestedTotal;
      cart.items[existingIndex].unitPriceUsd = product.priceUsd;
      cart.items[existingIndex].maxStock = product.stock;
    } else {
      cart.items.push({
        productId: product._id as mongoose.Types.ObjectId,
        slug: product.slug,
        title: product.title,
        sellerName: product.sellerName,
        unitPriceUsd: product.priceUsd,
        quantity,
        maxStock: product.stock,
        imageUrl: product.imageUrl,
        variant: normalizedVariant,
      });
    }

    await cart.save();
    const { cart: reconciled, notices } = await reconcileCart(cart);

    res.status(200).json({
      success: true,
      data: formatCartPayload(reconciled.items, notices),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCartItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawProductId = String(req.params.productId ?? '');
    const { quantity, variant } = req.body as {
      quantity: number;
      variant?: string;
    };

    const product = await resolveProductByIdentifier(rawProductId);
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw new AppError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
    }

    const idx = cart.items.findIndex(
      (item) =>
        String(item.productId) === String(product._id) &&
        (variant === undefined || (item.variant ?? '') === variant.trim())
    );

    if (idx === -1) {
      throw new AppError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
    }

    if (quantity === 0) {
      cart.items.splice(idx, 1);
    } else {
      if (quantity > product.stock) {
        throw new AppError(
          400,
          `Requested quantity exceeds available stock (${product.stock})`,
          'INSUFFICIENT_STOCK'
        );
      }
      cart.items[idx].quantity = quantity;
      cart.items[idx].unitPriceUsd = product.priceUsd;
      cart.items[idx].maxStock = product.stock;
    }

    await cart.save();
    const { cart: reconciled, notices } = await reconcileCart(cart);

    res.status(200).json({
      success: true,
      data: formatCartPayload(reconciled.items, notices),
    });
  } catch (err) {
    next(err);
  }
}

export async function removeCartItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawProductId = String(req.params.productId ?? '');
    const variantQuery =
      typeof req.query.variant === 'string' ? req.query.variant.trim() : undefined;

    const product = await resolveProductByIdentifier(rawProductId);
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      res.status(200).json({
        success: true,
        data: formatCartPayload([]),
      });
      return;
    }

    const beforeLen = cart.items.length;
    cart.items = cart.items.filter((item) => {
      if (String(item.productId) !== String(product._id)) return true;
      if (variantQuery !== undefined) {
        return (item.variant ?? '') !== variantQuery;
      }
      return false;
    });

    if (cart.items.length !== beforeLen) {
      await cart.save();
    }

    const { cart: reconciled, notices } = await reconcileCart(cart);
    res.status(200).json({
      success: true,
      data: formatCartPayload(reconciled.items, notices),
    });
  } catch (err) {
    next(err);
  }
}

export async function clearCart(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } });
    res.status(200).json({
      success: true,
      data: formatCartPayload([]),
    });
  } catch (err) {
    next(err);
  }
}
