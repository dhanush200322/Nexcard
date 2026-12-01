import { Router } from 'express';
import { z } from 'zod';
import {
  addCartItem,
  clearCart,
  getCart,
  mergeCart,
  removeCartItem,
  updateCartItem,
} from '../controllers/cartController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const cartRouter = Router();

const addCartItemSchema = z
  .object({
    productId: z.string().trim().min(1, 'productId is required').max(120),
    quantity: z.coerce.number().int().min(1).max(99).default(1),
    variant: z.string().trim().max(80).optional(),
  })
  .strict();

const updateCartItemSchema = z
  .object({
    quantity: z.coerce.number().int().min(0).max(99),
    variant: z.string().trim().max(80).optional(),
  })
  .strict();

const productIdParamSchema = z.object({
  productId: z.string().trim().min(1).max(120),
});

const mergeCartSchema = z
  .object({
    items: z.array(addCartItemSchema).min(1, 'At least one guest cart item is required').max(50),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

cartRouter.use('/cart', requireAuth);

cartRouter.get('/cart', getCart);
cartRouter.post('/cart', validateRequest({ body: addCartItemSchema }), addCartItem);
cartRouter.post('/cart/items', validateRequest({ body: addCartItemSchema }), addCartItem);
cartRouter.post('/cart/merge', validateRequest({ body: mergeCartSchema }), mergeCart);
cartRouter.patch(
  '/cart/items/:productId',
  validateRequest({ params: productIdParamSchema, body: updateCartItemSchema }),
  updateCartItem
);
cartRouter.delete(
  '/cart/items/:productId',
  validateRequest({ params: productIdParamSchema }),
  removeCartItem
);
cartRouter.delete('/cart', clearCart);
