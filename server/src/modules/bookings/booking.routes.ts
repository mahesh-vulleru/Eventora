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
import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { Booking } from './booking.model';
import { Event, IEvent } from '../events/event.model';
import { Types } from 'mongoose';

interface PopulatedEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: Date;
  endDate: Date;
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
  };
  schedule: Array<{ title: string; startTime: Date; endTime?: Date; description?: string }>;
  status: string;
}

interface PopulatedBooking {
  _id: Types.ObjectId;
  bookingReference: string;
  status: string;
  eventId: PopulatedEvent | null;
}

export const bookingRouter = Router();

bookingRouter.use(authenticate, authorizeRoles('customer'));

bookingRouter.get(
  '/my',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const bookings = await Booking.find({
      userId,
      status: { $in: ['confirmed', 'pending'] },
    })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
        match: { status: 'published' },
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedBooking[]>();

    const now = new Date();
    const upcomingBookings = bookings
      .filter((booking) => {
        const event = booking.eventId;
        return event && event.status === 'published' && event.endDate >= now;
      })
      .sort((a, b) => a.eventId!.startDate.getTime() - b.eventId!.startDate.getTime());

    const data = upcomingBookings.map((booking) => {
      const event = booking.eventId;
      if (!event) return null;

      return {
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        event: {
          id: event._id.toString(),
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bannerUrl: event.bannerUrl ?? null,
          startDate: event.startDate,
          endDate: event.endDate,
          venue: event.venue
            ? {
                name: event.venue.name,
                address: event.venue.address ?? '',
                city: event.venue.city ?? '',
                country: event.venue.country ?? '',
                isOnline: event.venue.isOnline,
                streamUrl: event.venue.streamUrl ?? null,
              }
            : null,
          schedule: (event.schedule ?? [])
            .slice()
            .sort((left, right) => left.startTime.getTime() - right.startTime.getTime())
            .map((item) => ({
              title: item.title,
              startTime: item.startTime,
              endTime: item.endTime,
              description: item.description,
            })),
        },
      };
    }).filter(Boolean);

    sendResponse(res, 200, 'Upcoming bookings retrieved successfully', {
      bookings: data,
      count: data.length,
    });
  })
);

bookingRouter.get(
  '/my/all',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const bookings = await Booking.find({ userId })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedBooking[]>();

    const now = new Date();
    const data = bookings.map((booking) => {
      const event = booking.eventId;
      if (!event) return null;

      const isUpcoming = event.status === 'published' && event.endDate >= now;
      const isPast = event.endDate < now;
      const isCancelled = booking.status === 'cancelled' || booking.status === 'refunded' || event.status === 'cancelled';

      return {
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        event: {
          id: event._id.toString(),
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bannerUrl: event.bannerUrl ?? null,
          startDate: event.startDate,
          endDate: event.endDate,
          venue: event.venue
            ? {
                name: event.venue.name,
                address: event.venue.address ?? '',
                city: event.venue.city ?? '',
                country: event.venue.country ?? '',
                isOnline: event.venue.isOnline,
                streamUrl: event.venue.streamUrl ?? null,
              }
            : null,
          schedule: (event.schedule ?? [])
            .slice()
            .sort((left, right) => left.startTime.getTime() - right.startTime.getTime())
            .map((item) => ({
              title: item.title,
              startTime: item.startTime,
              endTime: item.endTime,
              description: item.description,
            })),
        },
        isUpcoming,
        isPast,
        isCancelled,
      };
    }).filter(Boolean);

    sendResponse(res, 200, 'All bookings retrieved successfully', {
      bookings: data,
      count: data.length,
    });
  })
);
