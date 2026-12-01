import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type CategoryIconKey = 'tech' | 'home' | 'audio' | 'desk';

export interface ICategory extends Document {
  slug: string;
  name: string;
  subtitle?: string;
  parentId?: Types.ObjectId | null;
  itemCount: number;
  verified: boolean;
  icon: CategoryIconKey;
  imageUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    subtitle: {
      type: String,
      trim: true,
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    itemCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    icon: {
      type: String,
      enum: ['tech', 'home', 'audio', 'desk'],
      default: 'tech',
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema);
