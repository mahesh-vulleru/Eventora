import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBooking extends Document {
  bookingReference: string;
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  items: Array<{
    ticketTypeId: Types.ObjectId;
    quantity: number;
    unitPrice: number;
  }>;
  couponId?: Types.ObjectId;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'refunded';
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    bookingReference: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    items: [
      {
        ticketTypeId: { type: Schema.Types.ObjectId, ref: 'TicketType', required: true },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
      },
    ],
    couponId: { type: Schema.Types.ObjectId, ref: 'Coupon' },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'refunded'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

export const Booking = mongoose.model<IBooking>('Booking', bookingSchema);
