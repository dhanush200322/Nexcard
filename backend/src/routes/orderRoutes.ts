import { Router } from 'express';
import { z } from 'zod';
import {
  createDemoOrder,
  getOrderById,
  listOrders,
} from '../controllers/orderController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter, getUserOrIpKey } from '../middleware/rateLimit.js';
import { validateRequest } from '../middleware/validate.js';

export const orderRouter = Router();

const demoOrderRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  keyPrefix: 'orders:demo',
  keyGenerator: getUserOrIpKey,
  message: 'Too many order creation attempts. Please try again later.',
});

const createDemoOrderSchema = z
  .object({
    currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
    directItem: z
      .object({
        productId: z.string().trim().min(1).max(120),
        quantity: z.coerce.number().int().min(1).max(20),
        variant: z.string().trim().max(80).optional(),
      })
      .strict()
      .optional(),
    shippingAddress: z
      .object({
        fullName: z.string().trim().min(2).max(100),
        email: z.string().trim().email(),
        street: z.string().trim().min(5).max(160),
        city: z.string().trim().min(2).max(80),
        postalCode: z.string().trim().min(3).max(20),
        country: z.string().trim().min(2).max(80),
      })
      .strict(),
  })
  .strict();

const listOrdersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const orderIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

orderRouter.use('/orders', requireAuth);

orderRouter.post(
  '/orders/demo',
  demoOrderRateLimiter,
  validateRequest({ body: createDemoOrderSchema }),
  createDemoOrder
);
orderRouter.get(
  '/orders',
  validateRequest({ query: listOrdersQuerySchema }),
  listOrders
);
orderRouter.get(
  '/orders/:id',
  validateRequest({ params: orderIdParamSchema }),
  getOrderById
);
