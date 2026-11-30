import { Router } from 'express';
import { z } from 'zod';
import {
  getAdminOverview,
  getSellerApplicationById,
  listAdminProducts,
  listAuditLogs,
  listSellerApplications,
  moderateProductStatus,
  reviewSellerApplication,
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
