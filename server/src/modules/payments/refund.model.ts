import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IRefund extends Document {
  paymentId: Types.ObjectId;
  bookingId: Types.ObjectId;
  userId: Types.ObjectId;
  amount: number;
  reason?: string;
  providerRefundId?: string;
  status: 'requested' | 'processing' | 'processed' | 'failed';
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const refundSchema = new Schema<IRefund>(
  {
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String },
    providerRefundId: { type: String },
    status: {
      type: String,
      enum: ['requested', 'processing', 'processed', 'failed'],
      default: 'requested',
      index: true,
    },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

export const Refund = mongoose.model<IRefund>('Refund', refundSchema);
