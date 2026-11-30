import { Router } from 'express';
import { z } from 'zod';
import {
  addToWishlist,
  checkWishlistItem,
  getWishlist,
  removeFromWishlist,
} from '../controllers/wishlistController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const wishlistRouter = Router();

const listWishlistQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

const addWishlistBodySchema = z
  .object({
    productId: z.string().trim().min(1).max(120),
  })
  .strict();

const productParamSchema = z.object({
  productId: z.string().trim().min(1).max(120),
});

wishlistRouter.use('/wishlist', requireAuth);

wishlistRouter.get(
  '/wishlist',
  validateRequest({ query: listWishlistQuerySchema }),
  getWishlist
);
wishlistRouter.post(
  '/wishlist',
  validateRequest({ body: addWishlistBodySchema }),
  addToWishlist
);
wishlistRouter.get(
  '/wishlist/check/:productId',
  validateRequest({ params: productParamSchema }),
  checkWishlistItem
);
wishlistRouter.delete(
  '/wishlist/:productId',
  validateRequest({ params: productParamSchema }),
  removeFromWishlist
);
