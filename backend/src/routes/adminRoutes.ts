import { Router } from 'express';
import { z } from 'zod';
import {
  getAdminOrderById,
  getAdminOverview,
  getSellerApplicationById,
  listAdminOrders,
  listAdminProducts,
  listAdminReviews,
  listAdminUsers,
  listAuditLogs,
  listSellerApplications,
  moderateProductStatus,
  moderateReviewStatus,
  reviewSellerApplication,
  updateAdminUserStatus,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const adminRouter = Router();

const listApplicationsQuerySchema = z
  .object({
    status: z.enum(['all', 'pending', 'approved', 'rejected']).optional(),
  })
  .strict();

const reviewApplicationBodySchema = z
  .object({
    status: z.enum(['approved', 'rejected']),
    rejectionReason: z.string().trim().max(300).optional(),
  })
  .strict();

const listAdminProductsQuerySchema = z
  .object({
    status: z.enum(['all', 'active', 'draft', 'archived']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const moderateProductBodySchema = z
  .object({
    status: z.enum(['active', 'draft', 'archived']),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

const auditLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

const listUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    role: z
      .enum(['all', 'customer', 'seller_pending', 'seller_approved', 'admin'])
      .optional(),
    status: z.enum(['all', 'active', 'disabled']).optional(),
    q: z.string().trim().max(80).optional(),
  })
  .strict();

const updateUserStatusBodySchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

const listAdminOrdersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    status: z.enum(['all', 'Placed', 'Confirmed', 'Shipped', 'Delivered']).optional(),
  })
  .strict();

const listAdminReviewsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    status: z.enum(['all', 'published', 'hidden']).optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
  })
  .strict();

const moderateReviewStatusBodySchema = z
  .object({
    status: z.enum(['published', 'hidden']),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

adminRouter.use('/admin', requireAuth, requireRole('admin'));

adminRouter.get('/admin/overview', getAdminOverview);
adminRouter.get(
  '/admin/seller-applications',
  validateRequest({ query: listApplicationsQuerySchema }),
  listSellerApplications
);
adminRouter.get(
  '/admin/seller-applications/:id',
  validateRequest({ params: idParamSchema }),
  getSellerApplicationById
);
adminRouter.patch(
  '/admin/seller-applications/:id/status',
  validateRequest({ params: idParamSchema, body: reviewApplicationBodySchema }),
  reviewSellerApplication
);
adminRouter.get(
  '/admin/products',
  validateRequest({ query: listAdminProductsQuerySchema }),
  listAdminProducts
);
adminRouter.patch(
  '/admin/products/:id/status',
  validateRequest({ params: idParamSchema, body: moderateProductBodySchema }),
  moderateProductStatus
);
adminRouter.get(
  '/admin/audit-logs',
  validateRequest({ query: auditLogsQuerySchema }),
  listAuditLogs
);
adminRouter.get(
  '/admin/users',
  validateRequest({ query: listUsersQuerySchema }),
  listAdminUsers
);
adminRouter.patch(
  '/admin/users/:id/status',
  validateRequest({ params: idParamSchema, body: updateUserStatusBodySchema }),
  updateAdminUserStatus
);
adminRouter.get(
  '/admin/orders',
  validateRequest({ query: listAdminOrdersQuerySchema }),
  listAdminOrders
);
adminRouter.get(
  '/admin/orders/:id',
  validateRequest({ params: idParamSchema }),
  getAdminOrderById
);
adminRouter.get(
  '/admin/reviews',
  validateRequest({ query: listAdminReviewsQuerySchema }),
  listAdminReviews
);
adminRouter.patch(
  '/admin/reviews/:id/status',
  validateRequest({ params: idParamSchema, body: moderateReviewStatusBodySchema }),
  moderateReviewStatus
);
