import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRecentlyViewedEvent extends Document {
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  viewedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recentlyViewedEventSchema = new Schema<IRecentlyViewedEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    viewedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

recentlyViewedEventSchema.index({ userId: 1, eventId: 1 }, { unique: true });
recentlyViewedEventSchema.index({ userId: 1, viewedAt: -1 });

export const RecentlyViewedEvent = mongoose.model<IRecentlyViewedEvent>(
  'RecentlyViewedEvent',
  recentlyViewedEventSchema
);
