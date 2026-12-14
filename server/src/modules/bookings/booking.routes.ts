import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Ticket } from '../tickets/ticket.model';
import { TicketType } from '../tickets/ticketType.model';
import { Booking } from './booking.model';

export const bookingRouter = Router();

const createBookingSchema = z.object({
  body: z.object({
    eventId: z.string().min(1),
    ticketTypeId: z.string().min(1),
    quantity: z.number().int().min(1).max(20),
    attendeeName: z.string().min(2).max(100),
    attendeeEmail: z.string().email(),
  }),
});

bookingRouter.post(
  '/',
  authenticate,
  validateRequest(createBookingSchema),
  asyncHandler(async (req, res) => {
    const { eventId, ticketTypeId, quantity, attendeeName, attendeeEmail } = req.body;

    // Atomic inventory reservation: only increment quantitySold if enough tickets remain
    const ticketType = await TicketType.findOneAndUpdate(
      {
        _id: ticketTypeId,
        eventId,
        isActive: true,
        maxPerOrder: { $gte: quantity },
        $expr: { $lte: [{ $add: ['$quantitySold', quantity] }, '$quantityTotal'] },
      },
      { $inc: { quantitySold: quantity } },
      { new: true }
    );

    if (!ticketType) {
      throw new ApiError(409, 'Insufficient ticket inventory or invalid ticket category');
    }

    const subtotal = ticketType.price * quantity;
    const bookingReference = `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const booking = await Booking.create({
      bookingReference,
      userId: req.user?.userId,
      eventId,
      items: [{ ticketTypeId: ticketType._id, quantity, unitPrice: ticketType.price }],
      subtotal,
      discountAmount: 0,
      totalAmount: subtotal,
      currency: ticketType.currency,
      status: 'confirmed',
    });

    const tickets = await Promise.all(
      Array.from({ length: quantity }).map(() => {
        const ticketCode = `TCK-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
        return Ticket.create({
          bookingId: booking._id,
          eventId,
          ticketTypeId: ticketType._id,
          userId: req.user?.userId,
          ticketCode,
          qrPayload: JSON.stringify({ ticketCode, bookingId: booking._id.toString(), eventId }),
          attendeeName,
          attendeeEmail,
          status: 'valid',
        });
      })
    );

    sendResponse(res, 201, 'Booking created successfully', { booking, tickets });
  })
);

bookingRouter.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const bookings = await Booking.find({ userId: req.user?.userId })
      .populate('eventId', 'title slug startDate venue')
      .sort({ createdAt: -1 })
      .lean();
    sendResponse(res, 200, 'Bookings retrieved successfully', bookings);
  })
);

bookingRouter.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: req.user?.userId,
    })
      .populate('eventId', 'title slug startDate endDate venue')
      .lean();

    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }
    sendResponse(res, 200, 'Booking details retrieved', booking);
  })
);

bookingRouter.post(
  '/:id/cancel',
  authenticate,
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: req.user?.userId,
      status: { $in: ['pending', 'confirmed'] },
    });

    if (!booking) {
      throw new ApiError(404, 'Cancellable booking not found');
    }

    booking.status = 'cancelled';
    await booking.save();

    await Promise.all(
      booking.items.map((item) =>
        TicketType.findByIdAndUpdate(item.ticketTypeId, {
          $inc: { quantitySold: -item.quantity },
        })
      )
    );

    await Ticket.updateMany(
      { bookingId: booking._id, status: 'valid' },
      { $set: { status: 'cancelled' } }
    );

    sendResponse(res, 200, 'Booking cancelled successfully', booking);
  })
);
