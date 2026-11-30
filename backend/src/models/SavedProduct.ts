import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISavedProduct extends Document {
  userId: Types.ObjectId;
  productId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const savedProductSchema = new Schema<ISavedProduct>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Prevent duplicate saved products for the same customer
savedProductSchema.index({ userId: 1, productId: 1 }, { unique: true });
// Efficiently list a customer's saved items sorted by most recently saved
savedProductSchema.index({ userId: 1, createdAt: -1 });

export const SavedProduct = mongoose.model<ISavedProduct>(
  'SavedProduct',
  savedProductSchema
);
