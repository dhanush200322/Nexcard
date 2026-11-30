import { Notification, type NotificationKind } from '../models/Notification.js';
import { emitUserNotification } from '../realtime/socketServer.js';

export async function createAndEmitNotification(params: {
  recipientId: string;
  kind: NotificationKind;
  title: string;
  message: string;
  entityType?: 'Order' | 'SellerProfile' | 'Product' | 'System';
  entityId?: string;
  orderNumber?: string;
  eventKey?: string;
}) {
  let doc;

  if (params.eventKey) {
    const existing = await Notification.findOne({ eventKey: params.eventKey }).lean();
    if (existing) {
      return existing;
    }

    doc = await Notification.create({
      recipientId: params.recipientId,
      kind: params.kind,
      title: params.title,
      message: params.message,
      entityType: params.entityType,
      entityId: params.entityId,
      orderNumber: params.orderNumber,
      eventKey: params.eventKey,
      read: false,
    });
  } else {
    doc = await Notification.create({
      recipientId: params.recipientId,
      kind: params.kind,
      title: params.title,
      message: params.message,
      entityType: params.entityType,
      entityId: params.entityId,
      orderNumber: params.orderNumber,
      read: false,
    });
  }

  const payload = {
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

  emitUserNotification(params.recipientId, payload);
  return payload;
}
