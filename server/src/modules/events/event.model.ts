import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEvent extends Document {
  organizerId: Types.ObjectId;
  categoryId: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  description: string;
  bannerUrl?: string;
  galleryUrls: string[];
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
  };
  startDate: Date;
  endDate: Date;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  isFeatured: boolean;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    organizerId: { type: Schema.Types.ObjectId, ref: 'Organizer', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, required: true },
    description: { type: String, required: true },
    bannerUrl: { type: String },
    galleryUrls: { type: [{ type: String, trim: true }], default: [] },
    venue: {
      name: { type: String, required: true },
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: '' },
      isOnline: { type: Boolean, default: false },
      streamUrl: { type: String },
    },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled', 'completed'],
      default: 'draft',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', summary: 'text', tags: 'text' });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
