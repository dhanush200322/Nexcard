import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICartItem {
  productId: Types.ObjectId;
  slug: string;
  title: string;
  sellerName: string;
  unitPriceUsd: number;
  quantity: number;
  maxStock: number;
  imageUrl?: string;
  variant?: string;
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  items: ICartItem[];
  lastMergeKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const cartItemSchema = new Schema<ICartItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    slug: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    sellerName: { type: String, required: true, trim: true },
    unitPriceUsd: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    maxStock: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, trim: true },
    variant: { type: String, trim: true },
  },
  { _id: false }
);

const cartSchema = new Schema<ICart>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
    lastMergeKey: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Cart = mongoose.model<ICart>('Cart', cartSchema);
