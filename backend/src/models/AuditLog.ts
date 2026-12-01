import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AuditEntityType =
  | 'SellerProfile'
  | 'Product'
  | 'Order'
  | 'User'
  | 'Review'
  | 'Category';

export interface IAuditLog extends Document {
  actorId: Types.ObjectId;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actorEmail: {
      type: String,
      required: true,
      trim: true,
    },
    actorRole: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ['SellerProfile', 'Product', 'Order', 'User', 'Review', 'Category'],
      required: true,
    },
    entityId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
