import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type OrderStatus = 'Placed' | 'Confirmed' | 'Shipped' | 'Delivered';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP';

export interface IOrderLineSnapshot {
  productId: Types.ObjectId;
  sellerId?: Types.ObjectId;
  slug: string;
  title: string;
  sellerName: string;
  unitPriceUsd: number;
  quantity: number;
  lineStatus?: OrderStatus;
  variant?: string;
  imageUrl?: string;
}

export interface IOrder extends Document {
  userId: Types.ObjectId;
  orderNumber: string;
  idempotencyKey?: string;
  status: OrderStatus;
  paymentMode: 'DEMO_UNPAID';
  currency: CurrencyCode;
  subtotalUsd: number;
  shippingUsd: number;
  totalUsd: number;
  shippingAddress: {
    fullName: string;
    email: string;
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
  items: IOrderLineSnapshot[];
  createdAt: Date;
  updatedAt: Date;
}

const orderLineSnapshotSchema = new Schema<IOrderLineSnapshot>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    slug: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    sellerName: { type: String, required: true, trim: true },
    unitPriceUsd: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineStatus: {
      type: String,
      enum: ['Placed', 'Confirmed', 'Shipped', 'Delivered'],
      default: 'Placed',
    },
    variant: { type: String, trim: true },
    imageUrl: { type: String, trim: true },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Placed', 'Confirmed', 'Shipped', 'Delivered'],
      default: 'Placed',
    },
    paymentMode: {
      type: String,
      enum: ['DEMO_UNPAID'],
      default: 'DEMO_UNPAID',
      required: true,
    },
    currency: {
      type: String,
      enum: ['USD', 'EUR', 'GBP'],
      default: 'USD',
    },
    subtotalUsd: { type: Number, required: true, min: 0 },
    shippingUsd: { type: Number, required: true, min: 0, default: 0 },
    totalUsd: { type: Number, required: true, min: 0 },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, required: true, trim: true },
    },
    items: {
      type: [orderLineSnapshotSchema],
      required: true,
      validate: {
        validator: (arr: IOrderLineSnapshot[]) => arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Order = mongoose.model<IOrder>('Order', orderSchema);
