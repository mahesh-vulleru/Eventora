import mongoose, { Document, Schema, Types } from 'mongoose';

export interface EventScheduleItem {
  title: string;
  startTime: Date;
  endTime?: Date;
  description?: string;
}

export interface EventSeatingSection {
  name: string;
  rows: number;
  seatsPerRow: number;
  ticketTypeId?: Types.ObjectId;
  blockedSeats: string[];
}

export interface EventSeatingConfig {
  hasAssignedSeating: boolean;
  sections: EventSeatingSection[];
}

export type EventApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface IEvent extends Document {
  organizerId: Types.ObjectId;
  categoryId: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  description: string;
  termsAndConditions?: string;
  bannerUrl?: string;
  galleryUrls: string[];
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  startDate: Date;
  endDate: Date;
  schedule: EventScheduleItem[];
  seatingConfig?: EventSeatingConfig;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  approvalStatus: EventApprovalStatus;
  isFeatured: boolean;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const eventScheduleSchema = new Schema<EventScheduleItem>({
  title: { type: String, required: true, trim: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date },
  description: { type: String, trim: true },
});

const eventSchema = new Schema<IEvent>(
  {
    organizerId: { type: Schema.Types.ObjectId, ref: 'Organizer', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, required: true },
    description: { type: String, required: true },
    termsAndConditions: { type: String, trim: true },
    bannerUrl: { type: String },
    galleryUrls: { type: [{ type: String, trim: true }], default: [] },
    venue: {
      name: { type: String, required: true },
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: '' },
      isOnline: { type: Boolean, default: false },
      streamUrl: { type: String },
      coordinates: {
        lat: { type: Number, min: -90, max: 90 },
        lng: { type: Number, min: -180, max: 180 },
      },
    },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    schedule: { type: [eventScheduleSchema], default: [] },
    seatingConfig: {
      hasAssignedSeating: { type: Boolean, default: false },
      sections: {
        type: [
          {
            name: { type: String, required: true, trim: true },
            rows: { type: Number, required: true, min: 1, max: 50 },
            seatsPerRow: { type: Number, required: true, min: 1, max: 50 },
            ticketTypeId: { type: Schema.Types.ObjectId, ref: 'TicketType' },
            blockedSeats: { type: [{ type: String, trim: true }], default: [] },
          },
        ],
        default: [],
      },
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled', 'completed'],
      default: 'draft',
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', summary: 'text', tags: 'text' });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
