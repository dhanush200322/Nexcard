import type { NextFunction, Request, Response } from 'express';
import mongoose, { type Types } from 'mongoose';
import { getDatabaseHealth } from '../config/db.js';
import { Category, type CategoryIconKey } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';

function slugifyCategory(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'category';
}

function serializeCategory(
  cat: {
    _id: Types.ObjectId | string;
    slug: string;
    name: string;
    subtitle?: string;
    parentId?: Types.ObjectId | string | null;
    itemCount?: number;
    verified?: boolean;
    icon?: CategoryIconKey;
    imageUrl?: string;
    isActive?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  },
  extra?: {
    parentName?: string | null;
    parentSlug?: string | null;
    childCount?: number;
    productCount?: number;
  }
) {
  return {
    _id: String(cat._id),
    id: String(cat._id),
    slug: cat.slug,
    name: cat.name,
    subtitle: cat.subtitle,
    parentId: cat.parentId ? String(cat.parentId) : null,
    itemCount: cat.itemCount ?? 0,
    verified: Boolean(cat.verified),
    icon: cat.icon ?? 'tech',
    imageUrl: cat.imageUrl,
    isActive: cat.isActive ?? true,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
    ...extra,
  };
}

/**
 * Resolves a category slug together with all active descendant category slugs.
 * Preserves legacy exact slug behavior if no matching active category is found.
 */
export async function resolveDescendantCategorySlugs(
  categorySlug: string
): Promise<string[]> {
  const normalized = categorySlug.trim().toLowerCase();
  const activeCategories = await Category.find({ isActive: true })
    .select('_id slug parentId')
    .lean();

  const target = activeCategories.find((cat) => cat.slug === normalized);
  if (!target) {
    return [normalized];
  }

  const childrenByParent = new Map<string, Array<{ id: string; slug: string }>>();
  for (const cat of activeCategories) {
    if (!cat.parentId) continue;
    const pid = String(cat.parentId);
    const list = childrenByParent.get(pid) ?? [];
    list.push({ id: String(cat._id), slug: cat.slug });
    childrenByParent.set(pid, list);
  }

  const resultSlugs: string[] = [];
  const visitedIds = new Set<string>();
  const queue: Array<{ id: string; slug: string }> = [
    { id: String(target._id), slug: target.slug },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visitedIds.has(current.id)) continue;
    visitedIds.add(current.id);
    resultSlugs.push(current.slug);

    const children = childrenByParent.get(current.id) ?? [];
    for (const child of children) {
      if (!visitedIds.has(child.id)) {
        queue.push(child);
      }
    }
  }

  return Array.from(new Set(resultSlugs));
}

async function validateParentAssignment(
  categoryId: string | null,
  parentId: string | null | undefined,
  requireActiveParent: boolean
): Promise<Types.ObjectId | null> {
  if (!parentId) {
    return null;
  }

  const trimmedParentId = parentId.trim();
  if (!mongoose.isValidObjectId(trimmedParentId)) {
    throw new AppError(400, 'Invalid parent category identifier', 'INVALID_CATEGORY_PARENT');
  }

  if (categoryId && trimmedParentId === categoryId) {
    throw new AppError(400, 'A category cannot be its own parent', 'SELF_PARENT_CATEGORY');
  }

  const parentDoc = await Category.findById(trimmedParentId).select('_id parentId isActive').lean();
  if (!parentDoc) {
    throw new AppError(400, 'Parent category does not exist', 'INVALID_CATEGORY_PARENT');
  }

  if (requireActiveParent && !parentDoc.isActive) {
    throw new AppError(
      400,
      'Parent category must be active before linking child categories',
      'PARENT_CATEGORY_INACTIVE'
    );
  }

  if (categoryId) {
    const visited = new Set<string>([trimmedParentId]);
    let cursorParentId = parentDoc.parentId ? String(parentDoc.parentId) : null;

    while (cursorParentId) {
      if (cursorParentId === categoryId) {
        throw new AppError(
          400,
          'Circular category hierarchy is not allowed',
          'CIRCULAR_CATEGORY_HIERARCHY'
        );
      }
      if (visited.has(cursorParentId)) {
        break;
      }
      visited.add(cursorParentId);

      const ancestor = await Category.findById(cursorParentId).select('parentId').lean();
      cursorParentId = ancestor?.parentId ? String(ancestor.parentId) : null;
    }
  }

  return new mongoose.Types.ObjectId(trimmedParentId);
}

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
    const serialized = categories.map((cat) => serializeCategory(cat));

    res.status(200).json({
      success: true,
      data: serialized,
      meta: {
        total: serialized.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAdminCategories(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const [categories, productCounts] = await Promise.all([
      Category.find({}).sort({ name: 1 }).lean(),
      Product.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$categorySlug', count: { $sum: 1 } } },
      ]),
    ]);

    const byId = new Map<string, (typeof categories)[number]>();
    const childCounts = new Map<string, number>();
    for (const cat of categories) {
      byId.set(String(cat._id), cat);
      if (cat.parentId) {
        const pid = String(cat.parentId);
        childCounts.set(pid, (childCounts.get(pid) ?? 0) + 1);
      }
    }

    const productCountMap = new Map<string, number>();
    for (const row of productCounts) {
      if (row._id) {
        productCountMap.set(row._id.toLowerCase(), row.count);
      }
    }

    const data = categories.map((cat) => {
      const pid = cat.parentId ? String(cat.parentId) : null;
      const parent = pid ? byId.get(pid) : undefined;
      return serializeCategory(cat, {
        parentName: parent ? parent.name : null,
        parentSlug: parent ? parent.slug : null,
        childCount: childCounts.get(String(cat._id)) ?? 0,
        productCount: productCountMap.get(cat.slug.toLowerCase()) ?? 0,
      });
    });

    res.status(200).json({
      success: true,
      data,
      meta: {
        total: data.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createAdminCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = req.user!;
    const {
      name,
      slug: rawSlug,
      subtitle,
      parentId,
      icon = 'tech',
      imageUrl,
      verified = true,
      isActive = true,
    } = req.body as {
      name: string;
      slug?: string;
      subtitle?: string;
      parentId?: string | null;
      icon?: CategoryIconKey;
      imageUrl?: string;
      verified?: boolean;
      isActive?: boolean;
    };

    const slug = slugifyCategory(rawSlug?.trim() || name);
    const existingSlug = await Category.findOne({ slug }).select('_id').lean();
    if (existingSlug) {
      throw new AppError(409, `Category slug "${slug}" already exists`, 'CATEGORY_SLUG_EXISTS');
    }

    const resolvedParentId = await validateParentAssignment(null, parentId, true);

    const created = await Category.create({
      name: name.trim(),
      slug,
      subtitle: subtitle?.trim() || undefined,
      parentId: resolvedParentId,
      icon,
      imageUrl: imageUrl?.trim() || undefined,
      verified,
      isActive,
    });

    await recordAuditLog({
      actor,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: String(created._id),
      metadata: {
        name: created.name,
        slug: created.slug,
        parentId: created.parentId ? String(created.parentId) : null,
        isActive: created.isActive,
      },
    });

    res.status(201).json({
      success: true,
      data: serializeCategory(created.toObject()),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdminCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = req.user!;
    const rawId = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(rawId)) {
      throw new AppError(400, 'Invalid category identifier', 'INVALID_ID');
    }

    const category = await Category.findById(rawId);
    if (!category) {
      throw new AppError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
    }

    const body = req.body as {
      name?: string;
      slug?: string;
      subtitle?: string | null;
      parentId?: string | null;
      icon?: CategoryIconKey;
      imageUrl?: string | null;
      verified?: boolean;
      isActive?: boolean;
    };

    const oldSlug = category.slug;
    if (body.name !== undefined) {
      category.name = body.name.trim();
    }

    if (body.slug !== undefined) {
      const nextSlug = slugifyCategory(body.slug);
      if (nextSlug !== category.slug) {
        const duplicate = await Category.findOne({
          slug: nextSlug,
          _id: { $ne: category._id },
        })
          .select('_id')
          .lean();
        if (duplicate) {
          throw new AppError(
            409,
            `Category slug "${nextSlug}" already exists`,
            'CATEGORY_SLUG_EXISTS'
          );
        }
        category.slug = nextSlug;
      }
    }

    if (body.subtitle !== undefined) {
      category.subtitle = body.subtitle ? body.subtitle.trim() : undefined;
    }

    if (body.icon !== undefined) {
      category.icon = body.icon;
    }

    if (body.imageUrl !== undefined) {
      category.imageUrl = body.imageUrl ? body.imageUrl.trim() : undefined;
    }

    if (body.verified !== undefined) {
      category.verified = body.verified;
    }

    if (body.isActive !== undefined) {
      category.isActive = body.isActive;
    }

    if (body.parentId !== undefined) {
      const currentParentId = category.parentId ? String(category.parentId) : null;
      const incomingParentId = body.parentId ? body.parentId.trim() : null;
      const isChangingParent = incomingParentId !== currentParentId;
      const resolvedParentId = await validateParentAssignment(
        String(category._id),
        incomingParentId,
        isChangingParent || Boolean(category.isActive)
      );
      category.parentId = resolvedParentId;
    } else if (body.isActive === true && category.parentId) {
      await validateParentAssignment(String(category._id), String(category.parentId), true);
    }

    await category.save();

    if (oldSlug !== category.slug) {
      await Product.updateMany(
        { categorySlug: oldSlug },
        { $set: { categorySlug: category.slug } }
      );
    }

    await recordAuditLog({
      actor,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: String(category._id),
      metadata: {
        name: category.name,
        slug: category.slug,
        parentId: category.parentId ? String(category.parentId) : null,
        isActive: category.isActive,
      },
    });

    res.status(200).json({
      success: true,
      data: serializeCategory(category.toObject()),
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = req.user!;
    const rawId = String(req.params.id ?? '').trim();
    if (!mongoose.isValidObjectId(rawId)) {
      throw new AppError(400, 'Invalid category identifier', 'INVALID_ID');
    }

    const category = await Category.findById(rawId).lean();
    if (!category) {
      throw new AppError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
    }

    const [childCount, productCount] = await Promise.all([
      Category.countDocuments({ parentId: category._id }),
      Product.countDocuments({ categorySlug: category.slug }),
    ]);

    if (childCount > 0) {
      throw new AppError(
        409,
        `Cannot delete "${category.name}" because ${childCount} child ${
          childCount === 1 ? 'category references' : 'categories reference'
        } it. Reassign or delete child categories first.`,
        'CATEGORY_HAS_CHILDREN'
      );
    }

    if (productCount > 0) {
      throw new AppError(
        409,
        `Cannot delete "${category.name}" because ${productCount} ${
          productCount === 1 ? 'product references' : 'products reference'
        } it.`,
        'CATEGORY_HAS_PRODUCTS'
      );
    }

    await Category.deleteOne({ _id: category._id });

    await recordAuditLog({
      actor,
      action: 'CATEGORY_DELETED',
      entityType: 'Category',
      entityId: String(category._id),
      metadata: {
        name: category.name,
        slug: category.slug,
      },
    });

    res.status(200).json({
      success: true,
      data: {
        id: String(category._id),
        slug: category.slug,
      },
    });
  } catch (err) {
    next(err);
  }
}
