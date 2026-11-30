import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Product, type IProduct } from '../models/Product.js';
import { SavedProduct } from '../models/SavedProduct.js';
import { AppError } from '../utils/AppError.js';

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
    throw new AppError(404, 'Product not found or unavailable', 'PRODUCT_NOT_FOUND');
  }
  return product;
}

async function resolveAnyProductId(rawIdentifier: string): Promise<string> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed || !SLUG_OR_ID_PATTERN.test(trimmed)) {
    throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
  }

  if (mongoose.isValidObjectId(trimmed)) {
    return trimmed;
  }

  const bySlug = await Product.findOne({ slug: trimmed.toLowerCase() })
    .select('_id')
    .lean();
  if (!bySlug) {
    throw new AppError(404, 'Saved product not found', 'WISHLIST_ITEM_NOT_FOUND');
  }
  return String(bySlug._id);
}

export async function getWishlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const query = req.query as { page?: number; limit?: number };
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 24);
    const skip = (page - 1) * limit;

    const [records, allSavedRows, total] = await Promise.all([
      SavedProduct.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('productId')
        .lean(),
      SavedProduct.find({ userId }).select('productId').lean(),
      SavedProduct.countDocuments({ userId }),
    ]);

    const items = records.map((entry) => {
      const populated = entry.productId as unknown as (IProduct & { _id: mongoose.Types.ObjectId }) | null;
      if (!populated || typeof populated !== 'object' || !('title' in populated)) {
        return {
          id: String(entry._id),
          productId: String(entry.productId),
          slug: '',
          title: 'Unavailable Product',
          sellerName: 'NexCart Seller',
          categorySlug: '',
          priceUsd: 0,
          stock: 0,
          visualKind: 'deskpad' as const,
          visualTag: 'UNAVAILABLE',
          status: 'archived' as const,
          available: false,
          savedAt: entry.createdAt,
        };
      }

      const isAvailable = populated.status === 'active';
      return {
        id: String(entry._id),
        productId: String(populated._id),
        slug: populated.slug,
        title: populated.title,
        sellerName: populated.sellerName,
        categorySlug: populated.categorySlug,
        priceUsd: populated.priceUsd,
        stock: populated.stock,
        visualKind: populated.visualKind,
        visualTag: populated.visualTag,
        imageUrl: populated.imageUrl,
        variants: populated.variants ?? [],
        status: populated.status,
        available: isAvailable,
        savedAt: entry.createdAt,
      };
    });

    const savedProductIds = allSavedRows.map((row) => String(row.productId));
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: items,
      meta: {
        total,
        savedProductIds,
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

export async function addToWishlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { productId } = req.body as { productId: string };

    const product = await resolveActiveProduct(productId);
    const resolvedProductId = String(product._id);

    let alreadySaved = false;
    let savedDoc = await SavedProduct.findOne({
      userId,
      productId: resolvedProductId,
    });

    if (savedDoc) {
      alreadySaved = true;
    } else {
      try {
        savedDoc = await SavedProduct.create({
          userId,
          productId: resolvedProductId,
        });
      } catch (err) {
        if (
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: number }).code === 11000
        ) {
          alreadySaved = true;
          savedDoc = await SavedProduct.findOne({
            userId,
            productId: resolvedProductId,
          });
        } else {
          throw err;
        }
      }
    }

    const allSavedRows = await SavedProduct.find({ userId }).select('productId').lean();

    res.status(alreadySaved ? 200 : 201).json({
      success: true,
      data: {
        id: savedDoc ? String(savedDoc._id) : undefined,
        productId: resolvedProductId,
        slug: product.slug,
        title: product.title,
        alreadySaved,
      },
      meta: {
        savedProductIds: allSavedRows.map((row) => String(row.productId)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function removeFromWishlist(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawProductId = String(req.params.productId ?? '');
    const resolvedProductId = await resolveAnyProductId(rawProductId);

    const deleted = await SavedProduct.findOneAndDelete({
      userId,
      productId: resolvedProductId,
    });

    if (!deleted) {
      throw new AppError(404, 'Product is not in your wishlist', 'WISHLIST_ITEM_NOT_FOUND');
    }

    const allSavedRows = await SavedProduct.find({ userId }).select('productId').lean();

    res.status(200).json({
      success: true,
      data: {
        removedProductId: resolvedProductId,
      },
      meta: {
        savedProductIds: allSavedRows.map((row) => String(row.productId)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function checkWishlistItem(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const rawProductId = String(req.params.productId ?? '');
    const resolvedProductId = await resolveAnyProductId(rawProductId);

    const exists = await SavedProduct.exists({
      userId,
      productId: resolvedProductId,
    });

    res.status(200).json({
      success: true,
      data: {
        productId: resolvedProductId,
        saved: Boolean(exists),
      },
    });
  } catch (err) {
    next(err);
  }
}
