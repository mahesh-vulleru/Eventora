import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IOrganizer extends Document {
  ownerId: Types.ObjectId;
  organizationName: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  website?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  payoutAccountId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const organizerSchema = new Schema<IOrganizer>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    organizationName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String },
    logoUrl: { type: String },
    website: { type: String },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    payoutAccountId: { type: String },
  },
  { timestamps: true }
);

export const Organizer = mongoose.model<IOrganizer>('Organizer', organizerSchema);
