import type { NextFunction, Request, Response } from 'express';
import mongoose, { type SortOrder } from 'mongoose';
import { getDatabaseHealth } from '../config/db.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { resolveDescendantCategorySlugs } from './categoryController.js';

const SLUG_OR_ID_PATTERN = /^[a-zA-Z0-9-]+$/;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listProducts(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const {
      q,
      category,
      seller,
      minPrice,
      maxPrice,
      stock,
      featured,
      sort,
      page,
      limit,
    } = req.query as unknown as {
      q?: string;
      category?: string;
      seller?: string;
      minPrice?: number;
      maxPrice?: number;
      stock?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
      featured?: 'true' | 'false';
      sort: 'featured' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest';
      page: number;
      limit: number;
    };

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new AppError(
        400,
        'minPrice cannot be greater than maxPrice',
        'INVALID_PRICE_RANGE'
      );
    }

    const filter: Record<string, unknown> = { status: 'active' };

    if (category && category !== 'all') {
      const categorySlugs = await resolveDescendantCategorySlugs(category);
      filter.categorySlug =
        categorySlugs.length === 1 ? categorySlugs[0] : { $in: categorySlugs };
    }

    if (seller && seller !== 'all') {
      filter.sellerName = seller;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (minPrice !== undefined) priceFilter.$gte = minPrice;
      if (maxPrice !== undefined) priceFilter.$lte = maxPrice;
      filter.priceUsd = priceFilter;
    }

    if (stock === 'in_stock') {
      filter.stock = { $gt: 0 };
    } else if (stock === 'low_stock') {
      filter.stock = { $gt: 0, $lte: 5 };
    } else if (stock === 'out_of_stock') {
      filter.stock = 0;
    }

    if (featured === 'true') {
      filter.featured = true;
    } else if (featured === 'false') {
      filter.featured = false;
    }

    if (q && q.trim().length > 0) {
      const safePattern = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [
        { title: safePattern },
        { sellerName: safePattern },
        { visualTag: safePattern },
        { categorySlug: safePattern },
      ];
    }

    let sortSpec: Record<string, SortOrder> = { featured: -1, releaseOrder: -1, _id: 1 };
    if (sort === 'price_asc') {
      sortSpec = { priceUsd: 1, _id: 1 };
    } else if (sort === 'price_desc') {
      sortSpec = { priceUsd: -1, _id: 1 };
    } else if (sort === 'rating_desc') {
      sortSpec = { rating: -1, reviewCount: -1, _id: 1 };
    } else if (sort === 'newest') {
      sortSpec = { releaseOrder: -1, createdAt: -1, _id: 1 };
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Product.find(filter).sort(sortSpec).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: items,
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

export async function getProductById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const rawId = String(req.params.id ?? '').trim();
    if (!rawId || !SLUG_OR_ID_PATTERN.test(rawId)) {
      throw new AppError(400, 'Invalid product identifier format', 'INVALID_ID');
    }

    const isObjectId = mongoose.isValidObjectId(rawId);
    const query = isObjectId
      ? { _id: rawId, status: 'active' }
      : { slug: rawId.toLowerCase(), status: 'active' };

    const product = await Product.findOne(query).lean();
    if (!product) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (err) {
    next(err);
  }
}
