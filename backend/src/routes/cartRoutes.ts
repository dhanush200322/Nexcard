import { Router } from 'express';
import { z } from 'zod';
import {
  addCartItem,
  clearCart,
  getCart,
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

cartRouter.use('/cart', requireAuth);

cartRouter.get('/cart', getCart);
cartRouter.post('/cart', validateRequest({ body: addCartItemSchema }), addCartItem);
cartRouter.post('/cart/items', validateRequest({ body: addCartItemSchema }), addCartItem);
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
