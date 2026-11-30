import { Router } from 'express';
import { z } from 'zod';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';

export const notificationRouter = Router();

const listNotificationsQuerySchema = z
  .object({
    unread: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

notificationRouter.use('/notifications', requireAuth);

notificationRouter.get(
  '/notifications',
  validateRequest({ query: listNotificationsQuerySchema }),
  listNotifications
);
notificationRouter.patch('/notifications/read-all', markAllNotificationsRead);
notificationRouter.patch(
  '/notifications/:id/read',
  validateRequest({ params: idParamSchema }),
  markNotificationRead
);
