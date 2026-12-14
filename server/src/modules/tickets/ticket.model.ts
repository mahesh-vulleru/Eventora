import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITicket extends Document {
  bookingId: Types.ObjectId;
  eventId: Types.ObjectId;
  ticketTypeId: Types.ObjectId;
  userId: Types.ObjectId;
  ticketCode: string;
  qrPayload: string;
  attendeeName: string;
  attendeeEmail: string;
  status: 'valid' | 'checked_in' | 'cancelled' | 'refunded';
  checkedInAt?: Date;
  checkedInBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    ticketTypeId: { type: Schema.Types.ObjectId, ref: 'TicketType', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ticketCode: { type: String, required: true, unique: true },
    qrPayload: { type: String, required: true },
    attendeeName: { type: String, required: true },
    attendeeEmail: { type: String, required: true },
    status: {
      type: String,
      enum: ['valid', 'checked_in', 'cancelled', 'refunded'],
      default: 'valid',
      index: true,
    },
    checkedInAt: { type: Date },
    checkedInBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Ticket = mongoose.model<ITicket>('Ticket', ticketSchema);
