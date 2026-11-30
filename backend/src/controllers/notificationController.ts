import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';

function formatNotification(doc: {
  _id: unknown;
  kind: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  orderNumber?: string;
  read: boolean;
  createdAt: Date;
}) {
  return {
    id: String(doc._id),
    kind: doc.kind,
    title: doc.title,
    message: doc.message,
    entityType: doc.entityType,
    entityId: doc.entityId,
    orderNumber: doc.orderNumber,
    read: doc.read,
    createdAt: doc.createdAt,
  };
}

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { unread, page, limit } = req.query as unknown as {
      unread?: 'true' | 'false';
      page: number;
      limit: number;
    };

    const filter: Record<string, unknown> = { recipientId: userId };
    if (unread === 'true') {
      filter.read = false;
    } else if (unread === 'false') {
      filter.read = true;
    }

    const skip = (page - 1) * limit;

    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientId: userId, read: false }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: items.map((n) => formatNotification(n)),
      meta: {
        unreadCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id ?? '').trim();

    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'Invalid notification identifier format', 'INVALID_ID');
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, recipientId: userId },
      { $set: { read: true } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND');
    }

    const unreadCount = await Notification.countDocuments({
      recipientId: userId,
      read: false,
    });

    res.status(200).json({
      success: true,
      data: formatNotification(updated),
      meta: { unreadCount },
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    await Notification.updateMany(
      { recipientId: userId, read: false },
      { $set: { read: true } }
    );

    res.status(200).json({
      success: true,
      meta: { unreadCount: 0 },
    });
  } catch (err) {
    next(err);
  }
}
