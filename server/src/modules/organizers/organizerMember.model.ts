import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IOrganizerMember extends Document {
  organizerId: Types.ObjectId;
  userId: Types.ObjectId;
  role: 'owner' | 'manager' | 'checkin_staff';
  invitedBy?: Types.ObjectId;
  status: 'active' | 'invited' | 'revoked';
  createdAt: Date;
  updatedAt: Date;
}

const organizerMemberSchema = new Schema<IOrganizerMember>(
  {
    organizerId: { type: Schema.Types.ObjectId, ref: 'Organizer', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'manager', 'checkin_staff'], default: 'checkin_staff' },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['active', 'invited', 'revoked'], default: 'invited' },
  },
  { timestamps: true }
);

organizerMemberSchema.index({ organizerId: 1, userId: 1 }, { unique: true });

export const OrganizerMember = mongoose.model<IOrganizerMember>('OrganizerMember', organizerMemberSchema);
