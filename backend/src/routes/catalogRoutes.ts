import { Router } from 'express';
import { z } from 'zod';
import { listCategories } from '../controllers/categoryController.js';
import { getProductById, listProducts } from '../controllers/productController.js';
import { validateRequest } from '../middleware/validate.js';

export const catalogRouter = Router();

const listCategoriesQuerySchema = z
  .object({
    verified: z.enum(['true', 'false']).optional(),
  })
  .strict();

const listProductsQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(),
    seller: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    stock: z.enum(['all', 'in_stock', 'low_stock', 'out_of_stock']).optional(),
    featured: z.enum(['true', 'false']).optional(),
    sort: z
      .enum(['featured', 'price_asc', 'price_desc', 'rating_desc', 'newest'])
      .default('featured'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(6),
  })
  .strict();

const productIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

catalogRouter.get(
  '/categories',
  validateRequest({ query: listCategoriesQuerySchema }),
  listCategories
);

catalogRouter.get(
  '/products',
  validateRequest({ query: listProductsQuerySchema }),
  listProducts
);

catalogRouter.get(
  '/products/:id',
  validateRequest({ params: productIdParamSchema }),
  getProductById
);
