import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { InventoryHold } from './inventoryHold.model';
import { Ticket } from './ticket.model';
import { TicketType } from './ticketType.model';

export const ticketRouter = Router();

const createHoldSchema = z.object({
  body: z.object({
    ticketTypeId: z.string().min(1),
    quantity: z.number().int().min(1).max(20),
  }),
});

ticketRouter.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const tickets = await Ticket.find({ userId: req.user?.userId })
      .populate('eventId', 'title slug startDate venue')
      .populate('ticketTypeId', 'name price currency')
      .sort({ createdAt: -1 })
      .lean();
    sendResponse(res, 200, 'Tickets retrieved successfully', tickets);
  })
);

ticketRouter.get(
  '/:id/availability',
  asyncHandler(async (req, res) => {
    const ticketType = await TicketType.findById(req.params.id).lean();
    if (!ticketType || !ticketType.isActive) {
      throw new ApiError(404, 'Ticket category not found');
    }

    const now = new Date();
    const activeHolds = await InventoryHold.aggregate<{ held: number }>([
      {
        $match: {
          ticketTypeId: ticketType._id,
          status: 'active',
          expiresAt: { $gt: now },
        },
      },
      { $group: { _id: null, held: { $sum: '$quantity' } } },
    ]);

    const heldQuantity = activeHolds[0]?.held ?? 0;
    const availableQuantity = Math.max(
      0,
      ticketType.quantityTotal - (ticketType.quantitySold ?? 0) - heldQuantity
    );

    sendResponse(res, 200, 'Ticket availability retrieved', {
      ticketTypeId: ticketType._id.toString(),
      quantityTotal: ticketType.quantityTotal,
      quantitySold: ticketType.quantitySold,
      heldQuantity,
      availableQuantity,
      maxPerOrder: ticketType.maxPerOrder,
    });
  })
);

ticketRouter.post(
  '/holds',
  authenticate,
  validateRequest(createHoldSchema),
  asyncHandler(async (req, res) => {
    const { ticketTypeId, quantity } = req.body;
    const ticketType = await TicketType.findById(ticketTypeId).lean();
    if (!ticketType || !ticketType.isActive) {
      throw new ApiError(404, 'Ticket category not found');
    }

    if (quantity > ticketType.maxPerOrder) {
      throw new ApiError(400, `Maximum ${ticketType.maxPerOrder} tickets allowed per order`);
    }

    const now = new Date();
    const activeHolds = await InventoryHold.aggregate<{ held: number }>([
      {
        $match: {
          ticketTypeId: ticketType._id,
          status: 'active',
          expiresAt: { $gt: now },
        },
      },
      { $group: { _id: null, held: { $sum: '$quantity' } } },
    ]);

    const heldQuantity = activeHolds[0]?.held ?? 0;
    const available = ticketType.quantityTotal - (ticketType.quantitySold ?? 0) - heldQuantity;

    if (available < quantity) {
      throw new ApiError(409, 'Insufficient tickets available');
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const hold = await InventoryHold.create({
      ticketTypeId: ticketType._id,
      userId: req.user?.userId,
      quantity,
      expiresAt,
      status: 'active',
    });

    sendResponse(res, 201, 'Inventory hold created', hold);
  })
);

ticketRouter.delete(
  '/holds/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const hold = await InventoryHold.findOneAndUpdate(
      { _id: req.params.id, userId: req.user?.userId, status: 'active' },
      { $set: { status: 'expired' } },
      { new: true }
    ).lean();
    if (!hold) {
      throw new ApiError(404, 'Active hold not found');
    }
    sendResponse(res, 200, 'Inventory hold released', hold);
  })
);
