import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type NotificationKind = 'order' | 'seller' | 'system';

export interface INotification extends Document {
  recipientId: Types.ObjectId;
  kind: NotificationKind;
  title: string;
  message: string;
  entityType?: 'Order' | 'SellerProfile' | 'Product' | 'System';
  entityId?: string;
  orderNumber?: string;
  eventKey?: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    kind: {
      type: String,
      enum: ['order', 'seller', 'system'],
      default: 'order',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    entityType: {
      type: String,
      enum: ['Order', 'SellerProfile', 'Product', 'System'],
    },
    entityId: {
      type: String,
      trim: true,
    },
    orderNumber: {
      type: String,
      trim: true,
    },
    eventKey: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationSchema.index({ recipientId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  'Notification',
  notificationSchema
);
