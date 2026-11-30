import type { NextFunction, Request, Response } from 'express';
import { getDatabaseHealth } from '../config/db.js';
import { Category } from '../models/Category.js';
import { AppError } from '../utils/AppError.js';

export async function listCategories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const filter: Record<string, unknown> = { isActive: true };
    if (req.query.verified === 'true') {
      filter.verified = true;
    } else if (req.query.verified === 'false') {
      filter.verified = false;
    }

    const categories = await Category.find(filter).sort({ name: 1 }).lean();

    res.status(200).json({
      success: true,
      data: categories,
      meta: {
        total: categories.length,
      },
    });
  } catch (err) {
    next(err);
  }
}
