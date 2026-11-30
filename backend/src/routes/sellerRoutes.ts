import express, { Router } from 'express';
import { z } from 'zod';
import {
  applyForSeller,
  createSellerProduct,
  getMySellerApplication,
  getSellerDashboard,
  listSellerOrders,
  listSellerProducts,
  updateSellerOrderLineStatus,
  updateSellerProduct,
} from '../controllers/sellerController.js';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  uploadSellerProductImage,
} from '../controllers/uploadController.js';
import { requireApprovedSeller, requireAuth } from '../middleware/auth.js';
import { createRateLimiter, getUserOrIpKey } from '../middleware/rateLimit.js';
import { validateRequest } from '../middleware/validate.js';

export const sellerRouter = Router();

const productUploadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  keyPrefix: 'seller:upload',
  keyGenerator: getUserOrIpKey,
  message: 'Too many upload requests. Please try again later.',
});

function isSafeProductImageUrl(value: string): boolean {
  if (value.startsWith('/uploads/products/') || value.startsWith('/images/')) {
    return !value.includes('..');
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeProductImageUrl, 'Image URL must be a valid upload path or HTTP(S) URL');

const applySellerSchema = z
  .object({
    storeName: z.string().trim().min(2).max(80),
    specialty: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(80),
    description: z.string().trim().max(600).optional(),
  })
  .strict();

const createSellerProductSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    categorySlug: z.string().trim().min(2).max(60),
    priceUsd: z.coerce.number().min(1).max(100000),
    stock: z.coerce.number().int().min(0).max(10000),
    visualKind: z
      .enum(['headphones', 'lamp', 'pourover', 'deskpad', 'spotlight'])
      .default('lamp'),
    visualTag: z.string().trim().min(2).max(24),
    description: z.string().trim().max(1200).optional(),
    variants: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    shippingNote: z.string().trim().max(200).optional(),
    imageUrl: safeImageUrlSchema.optional(),
    galleryUrls: z.array(safeImageUrlSchema).max(5).optional(),
    status: z.enum(['active', 'draft']).default('active'),
  })
  .strict();

const updateSellerProductSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    categorySlug: z.string().trim().min(2).max(60).optional(),
    priceUsd: z.coerce.number().min(1).max(100000).optional(),
    stock: z.coerce.number().int().min(0).max(10000).optional(),
    visualKind: z
      .enum(['headphones', 'lamp', 'pourover', 'deskpad', 'spotlight'])
      .optional(),
    visualTag: z.string().trim().min(2).max(24).optional(),
    description: z.string().trim().max(1200).optional(),
    variants: z.array(z.string().trim().min(1).max(60)).max(10).optional(),
    shippingNote: z.string().trim().max(200).optional(),
    imageUrl: z.union([safeImageUrlSchema, z.literal(''), z.null()]).optional(),
    galleryUrls: z.array(safeImageUrlSchema).max(5).optional(),
    status: z.enum(['active', 'draft', 'archived']).optional(),
  })
  .strict();

const listSellerProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  status: z.enum(['all', 'active', 'draft', 'archived']).optional(),
});

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

const orderLineParamSchema = z.object({
  orderId: z.string().trim().min(1).max(120),
  productId: z.string().trim().min(1).max(120),
});

const orderLineStatusSchema = z
  .object({
    status: z.enum(['Confirmed', 'Shipped', 'Delivered']),
  })
  .strict();

sellerRouter.use('/seller', requireAuth);

sellerRouter.post(
  '/seller/apply',
  validateRequest({ body: applySellerSchema }),
  applyForSeller
);
sellerRouter.get('/seller/application', getMySellerApplication);

sellerRouter.get('/seller/dashboard', requireApprovedSeller, getSellerDashboard);
sellerRouter.get(
  '/seller/products',
  requireApprovedSeller,
  validateRequest({ query: listSellerProductsQuerySchema }),
  listSellerProducts
);
sellerRouter.post(
  '/seller/uploads/product-image',
  requireApprovedSeller,
  productUploadRateLimiter,
  express.raw({
    type: ['image/jpeg', 'image/png', 'image/webp'],
    limit: MAX_PRODUCT_IMAGE_BYTES,
  }),
  uploadSellerProductImage
);
sellerRouter.post(
  '/seller/products',
  requireApprovedSeller,
  validateRequest({ body: createSellerProductSchema }),
  createSellerProduct
);
sellerRouter.patch(
  '/seller/products/:id',
  requireApprovedSeller,
  validateRequest({ params: idParamSchema, body: updateSellerProductSchema }),
  updateSellerProduct
);
sellerRouter.get('/seller/orders', requireApprovedSeller, listSellerOrders);
sellerRouter.patch(
  '/seller/orders/:orderId/items/:productId/status',
  requireApprovedSeller,
  validateRequest({ params: orderLineParamSchema, body: orderLineStatusSchema }),
  updateSellerOrderLineStatus
);
