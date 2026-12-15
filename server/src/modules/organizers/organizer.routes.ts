import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Booking } from '../bookings/booking.model';
import { Event } from '../events/event.model';
import { Organizer } from './organizer.model';
import { OrganizerMember } from './organizerMember.model';
import { Ticket } from '../tickets/ticket.model';
import { TicketType } from '../tickets/ticketType.model';
import { Payment } from '../payments/payment.model';
import { User } from '../users/user.model';
import { Types } from 'mongoose';

export const organizerRouter = Router();

const updateProfileSchema = z.object({
  body: z.object({
    organizationName: z.string().min(2).max(120).optional(),
    description: z.string().max(1000).optional(),
    logoUrl: z.string().url().optional(),
    website: z.string().url().optional(),
  }),
});

organizerRouter.get(
  '/dashboard',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    const organizer = await Organizer.findOne({ ownerId: req.user?.userId }).lean();
    if (!organizer) {
      return sendResponse(res, 200, 'Organizer dashboard retrieved', {
        organizer: null,
        totalEvents: 0,
        totalBookings: 0,
        totalRevenue: 0,
        totalTicketsSold: 0,
        totalAttendees: 0,
      });
    }

    const events = await Event.find({ organizerId: organizer._id }).select('_id').lean();
    const eventIds = events.map((e) => e._id);
    const bookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('totalAmount items')
      .lean();

    const totalTicketsSold = bookings.reduce(
      (sum, b) => sum + b.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    );

    // Count unique attendees per event (by email), excluding cancelled/refunded
    const validTickets = await Ticket.find({
      eventId: { $in: eventIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('eventId attendeeEmail')
      .lean();

    // Deduplicate attendees per event
    const attendeesByEvent = new Map<string, Set<string>>();
    validTickets.forEach((ticket) => {
      const eventId = ticket.eventId.toString();
      if (!attendeesByEvent.has(eventId)) {
        attendeesByEvent.set(eventId, new Set());
      }
      attendeesByEvent.get(eventId)!.add(ticket.attendeeEmail.toLowerCase());
    });

    const totalAttendees = Array.from(attendeesByEvent.values()).reduce(
      (sum, emails) => sum + emails.size,
      0
    );

    // Calculate total revenue from successful payments (captured/authorized) minus refunds
    const payments = await Payment.find({
      bookingId: { $in: bookings.map((b) => b._id) },
      status: { $in: ['captured', 'authorized', 'refunded'] },
    })
      .select('amount status')
      .lean();

    const totalRevenue = payments.reduce((sum, p) => {
      if (p.status === 'refunded') return sum - p.amount;
      return sum + p.amount;
    }, 0);

    sendResponse(res, 200, 'Organizer dashboard retrieved', {
      organizer,
      totalEvents: events.length,
      totalBookings: bookings.length,
      totalRevenue,
      totalTicketsSold,
      totalAttendees,
    });
  })
);

organizerRouter.get(
  '/events',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      return sendResponse(res, 200, 'Organizer events retrieved', []);
    }
    const events = await Event.find({ organizerId: organizer._id })
      .sort({ createdAt: -1 })
      .lean();
    sendResponse(res, 200, 'Organizer events retrieved', events);
  })
);

organizerRouter.get(
  '/my/upcoming-events',
  authenticate,
  authorizeRoles('organizer'),
  asyncHandler(async (req, res) => {
    const organizerMember = await OrganizerMember.findOne({
      userId: new Types.ObjectId(req.user!.userId),
      status: 'active',
    }).select('organizerId').lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const now = new Date();
    const events = await Event.find({
      organizerId: organizerMember.organizerId,
      status: 'published',
      endDate: { $gte: now },
    })
      .select('title slug startDate endDate venue status')
      .sort({ startDate: 1 })
      .limit(10)
      .lean();

    const upcomingEvents = events.map((event) => ({
      id: event._id.toString(),
      title: event.title,
      slug: event.slug,
      startDate: event.startDate,
      endDate: event.endDate,
      venue: event.venue,
      status: event.status,
    }));

    sendResponse(res, 200, 'Upcoming events retrieved successfully', {
      events: upcomingEvents,
      count: upcomingEvents.length,
    });
  })
);

organizerRouter.put(
  '/profile',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const updated = await Organizer.findOneAndUpdate(
      { ownerId: req.user?.userId },
      { $set: req.body },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'Organizer profile not found');
    }
    sendResponse(res, 200, 'Organizer profile updated', updated);
  })
);

organizerRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const organizer = await Organizer.findById(req.params.id)
      .select('organizationName slug description logoUrl website verificationStatus')
      .lean();
    if (!organizer) {
      throw new ApiError(404, 'Organizer not found');
    }
    sendResponse(res, 200, 'Organizer retrieved', organizer);
  })
);

organizerRouter.use(authenticate, authorizeRoles('organizer'));

organizerRouter.get(
  '/my/stats',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const organizerMember = await OrganizerMember.findOne({
      userId,
      status: 'active',
    }).lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const organizerId = organizerMember.organizerId;

    const events = await Event.find({ organizerId }).select('_id').lean();
    const eventIds = events.map((e) => e._id);

    const confirmedBookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('items _id')
      .lean();

    const [totalEvents, publishedEvents, draftEvents, pendingApprovalEvents, validTickets, payments] =
      await Promise.all([
        Event.countDocuments({ organizerId }),
        Event.countDocuments({ organizerId, status: 'published' }),
        Event.countDocuments({ organizerId, status: 'draft' }),
        Event.countDocuments({ organizerId, approvalStatus: 'pending' }),
        Ticket.find({
          eventId: { $in: eventIds },
          status: { $in: ['valid', 'checked_in'] },
        })
          .select('eventId attendeeEmail')
          .lean(),
        Payment.find({
          bookingId: { $in: confirmedBookings.map((b) => b._id) },
          status: { $in: ['captured', 'authorized', 'refunded'] },
        })
          .select('amount status')
          .lean(),
      ]);

    const totalTicketsSold = confirmedBookings.reduce(
      (sum, b) => sum + b.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    );

    // Deduplicate attendees per event
    const attendeesByEvent = new Map<string, Set<string>>();
    validTickets.forEach((ticket) => {
      const eventId = ticket.eventId.toString();
      if (!attendeesByEvent.has(eventId)) {
        attendeesByEvent.set(eventId, new Set());
      }
      attendeesByEvent.get(eventId)!.add(ticket.attendeeEmail.toLowerCase());
    });

    const totalAttendees = Array.from(attendeesByEvent.values()).reduce(
      (sum, emails) => sum + emails.size,
      0
    );

    // Calculate total revenue from successful payments (captured/authorized) minus refunds
    const totalRevenue = payments.reduce((sum, p) => {
      if (p.status === 'refunded') return sum - p.amount;
      return sum + p.amount;
    }, 0);

    sendResponse(res, 200, 'Organizer stats retrieved successfully', {
      totalEvents,
      publishedEvents,
      draftEvents,
      pendingApprovalEvents,
      totalTicketsSold,
      totalAttendees,
      totalRevenue,
    });
  })
);

organizerRouter.get(
  '/my/recent-registrations',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const organizerMember = await OrganizerMember.findOne({
      userId,
      status: 'active',
    }).lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const organizerId = organizerMember.organizerId;

    const events = await Event.find({ organizerId }).select('_id').lean();
    const eventIds = events.map((e) => e._id);

    // Get recent confirmed bookings with populated event and ticket type info
    const recentBookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .populate({
        path: 'eventId',
        select: 'title',
      })
      .populate({
        path: 'items.ticketTypeId',
        select: 'name',
      })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean<{
        _id: Types.ObjectId;
        bookingReference: string;
        status: string;
        createdAt: Date;
        eventId: { _id: Types.ObjectId; title: string } | null;
        items: Array<{ ticketTypeId: { _id: Types.ObjectId; name: string } | null; quantity: number }>;
      }[]>();

    // Get attendee names from tickets for these bookings
    const bookingIds = recentBookings.map((b) => b._id);
    const tickets = await Ticket.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('bookingId attendeeName')
      .lean();

    // Map tickets to bookings
    const ticketsByBooking = new Map<string, string[]>();
    tickets.forEach((ticket) => {
      const bookingId = ticket.bookingId.toString();
      if (!ticketsByBooking.has(bookingId)) {
        ticketsByBooking.set(bookingId, []);
      }
      ticketsByBooking.get(bookingId)!.push(ticket.attendeeName);
    });

    const registrations = recentBookings.map((booking) => {
      const attendeeNames = ticketsByBooking.get(booking._id.toString()) ?? [];
      const ticketTypeName = booking.items[0]?.ticketTypeId?.name ?? 'Unknown';

      return {
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        attendeeName: attendeeNames.join(', ') || '—',
        eventName: booking.eventId?.title ?? 'Unknown Event',
        ticketType: ticketTypeName,
        registrationDate: booking.createdAt,
        bookingStatus: booking.status,
      };
    });

    sendResponse(res, 200, 'Recent registrations retrieved successfully', {
      registrations,
      count: registrations.length,
    });
  })
);

organizerRouter.get(
  '/my/revenue-chart',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const organizerMember = await OrganizerMember.findOne({
      userId,
      status: 'active',
    }).lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const organizerId = organizerMember.organizerId;

    const events = await Event.find({ organizerId }).select('_id').lean();
    const eventIds = events.map((e) => e._id);

    const confirmedBookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('_id createdAt')
      .lean();

    const bookingIds = confirmedBookings.map((b) => b._id);

    // Get payments for confirmed bookings (captured, authorized, refunded)
    const payments = await Payment.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['captured', 'authorized', 'refunded'] },
    })
      .select('amount status createdAt')
      .lean();

    // Calculate monthly revenue for last 6 months
    const now = new Date();
    const startMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const monthlyRevenue = new Map<string, number>();

    payments.forEach((payment) => {
      const paymentDate = new Date(payment.createdAt);
      if (paymentDate < startMonth || paymentDate >= nextMonthStart) return;

      const monthKey = `${paymentDate.getUTCFullYear()}-${String(paymentDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const currentRevenue = monthlyRevenue.get(monthKey) ?? 0;

      if (payment.status === 'refunded') {
        monthlyRevenue.set(monthKey, currentRevenue - payment.amount);
      } else {
        monthlyRevenue.set(monthKey, currentRevenue + payment.amount);
      }
    });

    const months = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(Date.UTC(startMonth.getUTCFullYear(), startMonth.getUTCMonth() + index, 1));
      const monthKey = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(monthDate);

      return {
        month: monthKey,
        label,
        revenue: monthlyRevenue.get(monthKey) ?? 0,
      };
    });

    sendResponse(res, 200, 'Monthly revenue chart data retrieved successfully', { months });
  })
);

organizerRouter.get(
  '/my/ticket-sales-chart',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const organizerMember = await OrganizerMember.findOne({
      userId,
      status: 'active',
    }).lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const organizerId = organizerMember.organizerId;

    const events = await Event.find({ organizerId }).select('_id').lean();
    const eventIds = events.map((e) => e._id);

    const confirmedBookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('items createdAt')
      .lean();

    // Calculate monthly ticket sales for last 6 months
    const now = new Date();
    const startMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
    const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const monthlyTickets = new Map<string, number>();

    confirmedBookings.forEach((booking) => {
      const bookingDate = new Date(booking.createdAt);
      if (bookingDate < startMonth || bookingDate >= nextMonthStart) return;

      const monthKey = `${bookingDate.getUTCFullYear()}-${String(bookingDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const ticketsInBooking = booking.items.reduce((sum, item) => sum + item.quantity, 0);
      monthlyTickets.set(monthKey, (monthlyTickets.get(monthKey) ?? 0) + ticketsInBooking);
    });

    const months = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(Date.UTC(startMonth.getUTCFullYear(), startMonth.getUTCMonth() + index, 1));
      const monthKey = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(monthDate);

      return {
        month: monthKey,
        label,
        tickets: monthlyTickets.get(monthKey) ?? 0,
      };
    });

    sendResponse(res, 200, 'Monthly ticket sales chart data retrieved successfully', { months });
  })
);

organizerRouter.get(
  '/my/event-performance',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const organizerMember = await OrganizerMember.findOne({
      userId,
      status: 'active',
    }).lean();

    if (!organizerMember) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const organizerId = organizerMember.organizerId;

    const events = await Event.find({ organizerId })
      .select('_id title slug status startDate endDate')
      .sort({ createdAt: -1 })
      .lean();

    const eventIds = events.map((e) => e._id);

    // Get confirmed bookings for these events
    const bookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('eventId items totalAmount')
      .lean();

    // Get valid tickets for these events
    const validTickets = await Ticket.find({
      eventId: { $in: eventIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('eventId attendeeEmail')
      .lean();

    // Get payments for these bookings
    const bookingIds = bookings.map((b) => b._id);
    const payments = await Payment.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['captured', 'authorized', 'refunded'] },
    })
      .select('bookingId amount status')
      .lean();

    // Build performance data per event
    const eventPerformanceMap = new Map<string, {
      eventId: string;
      title: string;
      slug: string;
      status: string;
      startDate: Date;
      endDate: Date;
      ticketsSold: number;
      registeredAttendees: number;
      totalRevenue: number;
    }>();

    events.forEach((event) => {
      eventPerformanceMap.set(event._id.toString(), {
        eventId: event._id.toString(),
        title: event.title,
        slug: event.slug,
        status: event.status,
        startDate: event.startDate,
        endDate: event.endDate,
        ticketsSold: 0,
        registeredAttendees: 0,
        totalRevenue: 0,
      });
    });

    // Calculate tickets sold per event
    bookings.forEach((booking) => {
      const eventId = booking.eventId.toString();
      const perf = eventPerformanceMap.get(eventId);
      if (perf) {
        perf.ticketsSold += booking.items.reduce((sum, item) => sum + item.quantity, 0);
      }
    });

    // Calculate registered attendees per event (deduplicated by email)
    const attendeesByEvent = new Map<string, Set<string>>();
    validTickets.forEach((ticket) => {
      const eventId = ticket.eventId.toString();
      if (!attendeesByEvent.has(eventId)) {
        attendeesByEvent.set(eventId, new Set());
      }
      attendeesByEvent.get(eventId)!.add(ticket.attendeeEmail.toLowerCase());
    });

    attendeesByEvent.forEach((emails, eventId) => {
      const perf = eventPerformanceMap.get(eventId);
      if (perf) {
        perf.registeredAttendees = emails.size;
      }
    });

    // Calculate revenue per event
    const paymentsByBooking = new Map<string, { amount: number; status: string }[]>();
    payments.forEach((payment) => {
      const bookingId = payment.bookingId.toString();
      if (!paymentsByBooking.has(bookingId)) {
        paymentsByBooking.set(bookingId, []);
      }
      paymentsByBooking.get(bookingId)!.push({ amount: payment.amount, status: payment.status });
    });

    bookings.forEach((booking) => {
      const eventId = booking.eventId.toString();
      const perf = eventPerformanceMap.get(eventId);
      if (perf) {
        const bookingPayments = paymentsByBooking.get(booking._id.toString()) ?? [];
        const revenue = bookingPayments.reduce((sum, p) => {
          if (p.status === 'refunded') return sum - p.amount;
          return sum + p.amount;
        }, 0);
        perf.totalRevenue += revenue;
      }
    });

    const eventPerformance = Array.from(eventPerformanceMap.values())
      .sort((a, b) => b.ticketsSold - a.ticketsSold);

    sendResponse(res, 200, 'Event performance comparison retrieved successfully', { events: eventPerformance });
  })
);

const organizerBookingsQuerySchema = z.object({
  eventId: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'cancelled', 'refunded']).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

organizerRouter.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const parsedQuery = organizerBookingsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid organizer bookings query parameters',
        parsedQuery.error.flatten().fieldErrors
      );
    }

    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(404, 'Organizer profile not found');
    }

    const events = await Event.find({ organizerId: organizer._id })
      .select('title slug startDate')
      .sort({ startDate: -1 })
      .lean();

    const { eventId, status, search, page, limit } = parsedQuery.data;

    if (eventId && !Types.ObjectId.isValid(eventId)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    const ownedEventIds = events.map((e) => e._id);
    if (eventId && !ownedEventIds.some((id) => id.toString() === eventId)) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    if (ownedEventIds.length === 0) {
      return sendResponse(
        res,
        200,
        'Organizer bookings retrieved successfully',
        { bookings: [], events: [] },
        { page, limit, total: 0, totalPages: 0 }
      );
    }

    const filter: Record<string, unknown> = {
      eventId: eventId ? new Types.ObjectId(eventId) : { $in: ownedEventIds },
    };
    if (status) {
      filter.status = status;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const matchingUsers = await User.find({
        $or: [{ name: regex }, { email: regex }],
      })
        .select('_id')
        .limit(50)
        .lean();
      filter.$or = [
        { bookingReference: regex },
        ...(matchingUsers.length > 0
          ? [{ userId: { $in: matchingUsers.map((u) => u._id) } }]
          : []),
      ];
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('eventId', 'title slug startDate')
        .populate('userId', 'name email')
        .populate('items.ticketTypeId', 'name price currency')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<{
          _id: Types.ObjectId;
          bookingReference: string;
          status: 'pending' | 'confirmed' | 'cancelled' | 'refunded';
          totalAmount: number;
          currency: string;
          createdAt: Date;
          eventId: { _id: Types.ObjectId; title: string; slug: string; startDate?: Date } | null;
          userId: { _id: Types.ObjectId; name: string; email: string } | null;
          items: Array<{
            ticketTypeId: { _id: Types.ObjectId; name: string; price: number; currency: string } | null;
            quantity: number;
            unitPrice: number;
          }>;
        }[]>(),
      Booking.countDocuments(filter),
    ]);

    const serialized = bookings.map((b) => ({
      _id: b._id.toString(),
      bookingReference: b.bookingReference,
      status: b.status,
      totalAmount: b.totalAmount,
      currency: b.currency,
      ticketCount: b.items.reduce((sum, item) => sum + item.quantity, 0),
      createdAt: b.createdAt,
      event: b.eventId
        ? {
            _id: b.eventId._id.toString(),
            title: b.eventId.title,
            slug: b.eventId.slug,
            startDate: b.eventId.startDate,
          }
        : null,
      customer: b.userId
        ? {
            _id: b.userId._id.toString(),
            name: b.userId.name,
            email: b.userId.email,
          }
        : null,
      items: b.items.map((item) => ({
        ticketTypeName: item.ticketTypeId?.name ?? 'Ticket',
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    }));

    sendResponse(
      res,
      200,
      'Organizer bookings retrieved successfully',
      { bookings: serialized, events },
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  })
);