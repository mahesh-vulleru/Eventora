import crypto from 'crypto';
import { Request, Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Event } from '../events/event.model';
import { Ticket } from '../tickets/ticket.model';
import { TicketType } from '../tickets/ticketType.model';
import { Booking } from './booking.model';

interface EventVenue {
  name: string;
  address: string;
  city: string;
  country: string;
  isOnline: boolean;
  streamUrl?: string;
}

interface PopulatedEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: Date;
  endDate: Date;
  venue: EventVenue | null;
  schedule: Array<{ title: string; startTime: Date; endTime?: Date; description?: string }>;
  status: string;
}

interface PopulatedBooking {
  _id: Types.ObjectId;
  bookingReference: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'refunded';
  eventId: PopulatedEvent | null;
}

interface RecentActivityBooking {
  _id: Types.ObjectId;
  bookingReference: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'refunded';
  totalAmount: number;
  currency: string;
  items: Array<{ quantity: number }>;
  createdAt: Date;
  updatedAt: Date;
  eventId: PopulatedEvent | null;
}

interface BookingSummary {
  totalBookings: number;
  ticketsPurchased: number;
  upcomingBookings: number;
}

const createBookingSchema = z.object({
  body: z.object({
    eventId: z.string().min(1),
    ticketTypeId: z.string().min(1),
    quantity: z.number().int().min(1).max(20),
    attendeeName: z.string().min(2).max(100),
    attendeeEmail: z.string().email(),
  }),
});

const getCustomerId = (req: Request): Types.ObjectId => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(401, 'Authentication required.');
  }
  return new Types.ObjectId(userId);
};

const serializeEvent = (event: PopulatedEvent) => ({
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
});

export const bookingRouter = Router();

bookingRouter.use(authenticate, authorizeRoles('customer'));

bookingRouter.post(
  '/',
  validateRequest(createBookingSchema),
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const { eventId, ticketTypeId, quantity, attendeeName, attendeeEmail } = req.body;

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
      throw new ApiError(409, 'Insufficient ticket inventory or invalid ticket category.');
    }

    const subtotal = ticketType.price * quantity;
    const bookingReference = `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const booking = await Booking.create({
      bookingReference,
      userId,
      eventId,
      items: [{ ticketTypeId: ticketType._id, quantity, unitPrice: ticketType.price }],
      subtotal,
      discountAmount: 0,
      totalAmount: subtotal,
      currency: ticketType.currency,
      status: 'confirmed',
    });

    const tickets = await Promise.all(
      Array.from({ length: quantity }, () => {
        const ticketCode = `TCK-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
        return Ticket.create({
          bookingId: booking._id,
          eventId,
          ticketTypeId: ticketType._id,
          userId,
          ticketCode,
          qrPayload: JSON.stringify({
            ticketCode,
            bookingId: booking._id.toString(),
            eventId,
          }),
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
  '/my/summary',
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const now = new Date();

    const [bookingSummaries, activeTickets] = await Promise.all([
      Booking.aggregate<BookingSummary>([
        { $match: { userId } },
        {
          $lookup: {
            from: Event.collection.name,
            localField: 'eventId',
            foreignField: '_id',
            as: 'event',
          },
        },
        { $unwind: { path: '$event', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: null,
            totalBookings: { $sum: 1 },
            ticketsPurchased: {
              $sum: {
                $cond: [
                  { $eq: ['$status', 'confirmed'] },
                  {
                    $reduce: {
                      input: { $ifNull: ['$items', []] },
                      initialValue: 0,
                      in: { $add: ['$$value', '$$this.quantity'] },
                    },
                  },
                  0,
                ],
              },
            },
            upcomingBookings: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['confirmed', 'pending']] },
                      { $eq: ['$event.status', 'published'] },
                      { $gte: ['$event.endDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $project: { _id: 0, totalBookings: 1, ticketsPurchased: 1, upcomingBookings: 1 } },
      ]),
      Ticket.countDocuments({
        userId,
        status: { $in: ['valid', 'checked_in'] },
      }),
    ]);

    const summary = bookingSummaries[0] ?? {
      totalBookings: 0,
      ticketsPurchased: 0,
      upcomingBookings: 0,
    };

    sendResponse(res, 200, 'Customer dashboard summary retrieved successfully', {
      ...summary,
      activeTickets,
    });
  })
);

bookingRouter.get(
  '/my/activity',
  asyncHandler(async (req, res) => {
    const bookings = await Booking.find({ userId: getCustomerId(req) })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
      })
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(5)
      .lean<RecentActivityBooking[]>();

    const activities = bookings.map((booking) => ({
      bookingId: booking._id.toString(),
      bookingReference: booking.bookingReference,
      status: booking.status,
      totalAmount: booking.totalAmount,
      currency: booking.currency,
      ticketCount: booking.items.reduce((total, item) => total + item.quantity, 0),
      activityAt: booking.updatedAt,
      event: booking.eventId ? serializeEvent(booking.eventId) : null,
    }));

    sendResponse(res, 200, 'Recent booking activity retrieved successfully', {
      activities,
      count: activities.length,
    });
  })
);

bookingRouter.get(
  '/my',
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const now = new Date();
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

    const upcomingBookings = bookings
      .filter((booking) => booking.eventId && booking.eventId.endDate >= now)
      .sort((left, right) => left.eventId!.startDate.getTime() - right.eventId!.startDate.getTime())
      .map((booking) => ({
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        event: serializeEvent(booking.eventId!),
      }));

    sendResponse(res, 200, 'Upcoming bookings retrieved successfully', {
      bookings: upcomingBookings,
      count: upcomingBookings.length,
    });
  })
);

bookingRouter.get(
  '/my/all',
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const now = new Date();
    const bookings = await Booking.find({ userId })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedBooking[]>();

    const allBookings = bookings.flatMap((booking) => {
      const event = booking.eventId;
      if (!event) return [];

      return [
        {
          bookingId: booking._id.toString(),
          bookingReference: booking.bookingReference,
          bookingStatus: booking.status,
          event: serializeEvent(event),
          isUpcoming: event.status === 'published' && event.endDate >= now,
          isPast: event.endDate < now,
          isCancelled:
            booking.status === 'cancelled' ||
            booking.status === 'refunded' ||
            event.status === 'cancelled',
        },
      ];
    });

    sendResponse(res, 200, 'All bookings retrieved successfully', {
      bookings: allBookings,
      count: allBookings.length,
    });
  })
);

bookingRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: getCustomerId(req),
    })
      .populate('eventId', 'title slug startDate endDate venue')
      .lean();

    if (!booking) {
      throw new ApiError(404, 'Booking not found.');
    }
    sendResponse(res, 200, 'Booking details retrieved successfully', booking);
  })
);

bookingRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.params.id,
      userId: getCustomerId(req),
      status: { $in: ['pending', 'confirmed'] },
    });

    if (!booking) {
      throw new ApiError(404, 'Cancellable booking not found.');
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
