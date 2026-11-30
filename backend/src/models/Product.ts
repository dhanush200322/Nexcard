import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ProductVisualKind = 'headphones' | 'lamp' | 'pourover' | 'deskpad' | 'spotlight';
export type ProductStatus = 'active' | 'draft' | 'archived';

export interface IProductSpec {
  label: string;
  value: string;
}

export interface IProductReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
}

export interface IProduct extends Document {
  slug: string;
  sku?: string;
  title: string;
  sellerId?: Types.ObjectId;
  sellerName: string;
  categorySlug: string;
  priceUsd: number;
  stock: number;
  visualKind: ProductVisualKind;
  visualTag: string;
  imageUrl?: string;
  galleryUrls: string[];
  description?: string;
  rating: number;
  reviewCount: number;
  variants: string[];
  featured: boolean;
  releaseOrder: number;
  specs: IProductSpec[];
  shippingNote?: string;
  reviews: IProductReview[];
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const productSpecSchema = new Schema<IProductSpec>(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productReviewSchema = new Schema<IProductReview>(
  {
    id: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    date: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    comment: { type: String, required: true, trim: true },
    verifiedPurchase: { type: Boolean, default: true },
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    sku: {
      type: String,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    sellerName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    categorySlug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    priceUsd: {
      type: Number,
      required: true,
      min: 0,
      index: true,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    visualKind: {
      type: String,
      enum: ['headphones', 'lamp', 'pourover', 'deskpad', 'spotlight'],
      default: 'headphones',
    },
    visualTag: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    galleryUrls: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      trim: true,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    reviewCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    variants: {
      type: [String],
      default: [],
    },
    featured: {
      type: Boolean,
      default: false,
      index: true,
    },
    releaseOrder: {
      type: Number,
      default: 0,
    },
    specs: {
      type: [productSpecSchema],
      default: [],
    },
    shippingNote: {
      type: String,
      trim: true,
    },
    reviews: {
      type: [productReviewSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'draft', 'archived'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productSchema.index({ title: 'text', sellerName: 'text', visualTag: 'text', description: 'text' });
productSchema.index({ status: 1, categorySlug: 1, priceUsd: 1 });
productSchema.index({ status: 1, featured: -1, releaseOrder: -1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);
