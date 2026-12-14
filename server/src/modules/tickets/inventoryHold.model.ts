import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IInventoryHold extends Document {
  ticketTypeId: Types.ObjectId;
  userId: Types.ObjectId;
  quantity: number;
  expiresAt: Date;
  status: 'active' | 'converted' | 'expired';
  createdAt: Date;
  updatedAt: Date;
}

const inventoryHoldSchema = new Schema<IInventoryHold>(
  {
    ticketTypeId: { type: Schema.Types.ObjectId, ref: 'TicketType', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quantity: { type: Number, required: true, min: 1 },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['active', 'converted', 'expired'], default: 'active' },
  },
  { timestamps: true }
);

inventoryHoldSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const InventoryHold = mongoose.model<IInventoryHold>('InventoryHold', inventoryHoldSchema);
