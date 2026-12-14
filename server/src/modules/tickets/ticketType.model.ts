import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITicketType extends Document {
  eventId: Types.ObjectId;
  name: string;
  description?: string;
  price: number;
  currency: string;
  quantityTotal: number;
  quantitySold: number;
  maxPerOrder: number;
  salesStartAt?: Date;
  salesEndAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ticketTypeSchema = new Schema<ITicketType>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    quantityTotal: { type: Number, required: true, min: 1 },
    quantitySold: { type: Number, default: 0, min: 0 },
    maxPerOrder: { type: Number, default: 10, min: 1 },
    salesStartAt: { type: Date },
    salesEndAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const TicketType = mongoose.model<ITicketType>('TicketType', ticketTypeSchema);
