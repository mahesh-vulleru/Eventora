import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Event } from '../events/event.model';
import { Organizer } from '../organizers/organizer.model';
import { OrganizerMember } from '../organizers/organizerMember.model';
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

const createTicketCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).optional(),
    price: z.coerce.number().min(0),
    currency: z.string().trim().min(3).max(5).default('INR'),
    quantityTotal: z.coerce.number().int().min(1),
    maxPerOrder: z.coerce.number().int().min(1).max(50).default(10),
    isActive: z.boolean().default(true),
  }),
});

const assertEventOwnership = async (
  eventId: string,
  userId?: string,
  role?: string
): Promise<void> => {
  if (!Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID');
  }
  if (role === 'admin') {
    const exists = await Event.exists({ _id: eventId });
    if (!exists) throw new ApiError(404, 'Event not found');
    return;
  }
  const objectUserId = new Types.ObjectId(userId);
  const member = await OrganizerMember.findOne({ userId: objectUserId, status: 'active' })
    .select('organizerId')
    .lean();
  const organizer = member
    ? { _id: member.organizerId }
    : await Organizer.findOne({ ownerId: objectUserId }).select('_id').lean();
  if (!organizer) {
    throw new ApiError(403, 'Organizer profile required');
  }
  const ownsEvent = await Event.exists({ _id: eventId, organizerId: organizer._id });
  if (!ownsEvent) {
    throw new ApiError(404, 'Event not found or unauthorized');
  }
};

ticketRouter.get(
  '/event/:eventId',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    await assertEventOwnership(req.params.eventId, req.user?.userId, req.user?.role);
    const categories = await TicketType.find({ eventId: req.params.eventId })
      .sort({ price: 1, name: 1 })
      .lean();
    sendResponse(res, 200, 'Ticket categories retrieved successfully', categories);
  })
);

ticketRouter.post(
  '/event/:eventId',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(createTicketCategorySchema),
  asyncHandler(async (req, res) => {
    await assertEventOwnership(req.params.eventId, req.user?.userId, req.user?.role);
    const escapedName = req.body.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicate = await TicketType.findOne({
      eventId: req.params.eventId,
      name: new RegExp(`^${escapedName}$`, 'i'),
    })
      .select('_id')
      .lean();
    if (duplicate) {
      throw new ApiError(409, 'A ticket category with this name already exists for this event');
    }

    const category = await TicketType.create({
      eventId: req.params.eventId,
      ...req.body,
    });
    sendResponse(res, 201, 'Ticket category created successfully', category);
  })
);

ticketRouter.delete(
  '/types/:ticketTypeId',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.ticketTypeId)) {
      throw new ApiError(400, 'Invalid ticket category ID');
    }
    const ticketType = await TicketType.findById(req.params.ticketTypeId);
    if (!ticketType) {
      throw new ApiError(404, 'Ticket category not found');
    }
    await assertEventOwnership(
      ticketType.eventId.toString(),
      req.user?.userId,
      req.user?.role
    );
    if ((ticketType.quantitySold ?? 0) > 0) {
      throw new ApiError(409, 'Cannot delete a ticket category that already has sold tickets');
    }
    await ticketType.deleteOne();
    sendResponse(res, 200, 'Ticket category deleted successfully');
  })
);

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

const updateTicketPricingSchema = z.object({
  body: z
    .object({
      price: z.coerce.number().min(0),
      currency: z.string().trim().min(3).max(5).optional(),
      quantityTotal: z.coerce.number().int().min(1),
      maxPerOrder: z.coerce.number().int().min(1).max(50),
      salesStartAt: z.string().datetime().nullable().optional(),
      salesEndAt: z.string().datetime().nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine(
      (data) => {
        if (!data.salesStartAt || !data.salesEndAt) return true;
        return new Date(data.salesEndAt).getTime() > new Date(data.salesStartAt).getTime();
      },
      { message: 'salesEndAt must be after salesStartAt', path: ['salesEndAt'] }
    ),
});

ticketRouter.patch(
  '/types/:ticketTypeId/pricing',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(updateTicketPricingSchema),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.ticketTypeId)) {
      throw new ApiError(400, 'Invalid ticket category ID');
    }

    const ticketType = await TicketType.findById(req.params.ticketTypeId);
    if (!ticketType) {
      throw new ApiError(404, 'Ticket category not found');
    }

    await assertEventOwnership(
      ticketType.eventId.toString(),
      req.user?.userId,
      req.user?.role
    );

    if (req.body.quantityTotal < (ticketType.quantitySold ?? 0)) {
      throw new ApiError(
        409,
        `Total capacity cannot be less than sold tickets (${ticketType.quantitySold})`
      );
    }

    ticketType.price = req.body.price;
    if (req.body.currency !== undefined) ticketType.currency = req.body.currency;
    ticketType.quantityTotal = req.body.quantityTotal;
    ticketType.maxPerOrder = req.body.maxPerOrder;
    if (req.body.salesStartAt !== undefined) {
      ticketType.salesStartAt = req.body.salesStartAt ? new Date(req.body.salesStartAt) : undefined;
    }
    if (req.body.salesEndAt !== undefined) {
      ticketType.salesEndAt = req.body.salesEndAt ? new Date(req.body.salesEndAt) : undefined;
    }
    if (req.body.isActive !== undefined) ticketType.isActive = req.body.isActive;

    await ticketType.save();
    sendResponse(res, 200, 'Ticket pricing updated successfully', ticketType);
  })
);
