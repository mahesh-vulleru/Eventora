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
import { Refund } from '../payments/refund.model';
import { User } from '../users/user.model';
import { RecentlyViewedEvent } from '../users/recentlyViewedEvent.model';
import { AuditLog } from '../auth/auditLog.model';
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

    const validTickets = await Ticket.find({
      eventId: { $in: eventIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('eventId attendeeEmail')
      .lean();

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
  '/bookings/:id',
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid booking ID');
    }

    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(403, 'Organizer profile required');
    }

    const booking = await Booking.findById(req.params.id)
      .populate('eventId', 'title slug startDate endDate venue organizerId')
      .populate('userId', 'name email phone')
      .populate('items.ticketTypeId', 'name price currency')
      .lean<{
        _id: Types.ObjectId;
        bookingReference: string;
        status: 'pending' | 'confirmed' | 'cancelled' | 'refunded';
        subtotal: number;
        discountAmount: number;
        totalAmount: number;
        currency: string;
        couponCode?: string;
        createdAt: Date;
        eventId: {
          _id: Types.ObjectId;
          title: string;
          slug: string;
          startDate?: Date;
          endDate?: Date;
          venue?: { name?: string; city?: string; country?: string; isOnline?: boolean };
          organizerId: Types.ObjectId;
        } | null;
        userId: { _id: Types.ObjectId; name: string; email: string; phone?: string } | null;
        items: Array<{
          ticketTypeId: { _id: Types.ObjectId; name: string; price: number; currency: string } | null;
          quantity: number;
          unitPrice: number;
        }>;
      }>();

    if (!booking || !booking.eventId) {
      throw new ApiError(404, 'Booking not found');
    }

    if (booking.eventId.organizerId.toString() !== organizer._id.toString()) {
      throw new ApiError(403, 'You do not have permission to view this booking');
    }

    const [tickets, payments, refunds] = await Promise.all([
      Ticket.find({ bookingId: booking._id })
        .populate('ticketTypeId', 'name')
        .select('ticketCode attendeeName attendeeEmail status checkedInAt ticketTypeId')
        .sort({ createdAt: 1 })
        .lean<{
          _id: Types.ObjectId;
          ticketCode: string;
          attendeeName: string;
          attendeeEmail: string;
          status: string;
          checkedInAt?: Date;
          ticketTypeId: { name: string } | null;
        }[]>(),
      Payment.find({ bookingId: booking._id })
        .select('provider providerOrderId providerPaymentId amount currency status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      Refund.find({ bookingId: booking._id })
        .select('amount reason providerRefundId status processedAt createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    sendResponse(res, 200, 'Booking details retrieved successfully', {
      booking: {
        _id: booking._id.toString(),
        bookingReference: booking.bookingReference,
        status: booking.status,
        subtotal: booking.subtotal,
        discountAmount: booking.discountAmount,
        totalAmount: booking.totalAmount,
        currency: booking.currency,
        couponCode: booking.couponCode ?? null,
        createdAt: booking.createdAt,
        event: {
          _id: booking.eventId._id.toString(),
          title: booking.eventId.title,
          slug: booking.eventId.slug,
          startDate: booking.eventId.startDate,
          endDate: booking.eventId.endDate,
          venue: booking.eventId.venue ?? null,
        },
        customer: booking.userId
          ? {
              _id: booking.userId._id.toString(),
              name: booking.userId.name,
              email: booking.userId.email,
              phone: booking.userId.phone ?? null,
            }
          : null,
        items: booking.items.map((item) => ({
          ticketTypeName: item.ticketTypeId?.name ?? 'Ticket',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
      },
      tickets: tickets.map((t) => ({
        _id: t._id.toString(),
        ticketCode: t.ticketCode,
        attendeeName: t.attendeeName,
        attendeeEmail: t.attendeeEmail,
        status: t.status,
        checkedInAt: t.checkedInAt ?? null,
        ticketTypeName: t.ticketTypeId?.name ?? 'Ticket',
      })),
      payments,
      refunds,
    });
  })
);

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

    const bookingIds = recentBookings.map((b) => b._id);
    const tickets = await Ticket.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('bookingId attendeeName')
      .lean();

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

    const payments = await Payment.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['captured', 'authorized', 'refunded'] },
    })
      .select('amount status createdAt')
      .lean();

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

    const bookings = await Booking.find({
      eventId: { $in: eventIds },
      status: 'confirmed',
    })
      .select('eventId items totalAmount')
      .lean();

    const validTickets = await Ticket.find({
      eventId: { $in: eventIds },
      status: { $in: ['valid', 'checked_in'] },
    })
      .select('eventId attendeeEmail')
      .lean();

    const bookingIds = bookings.map((b) => b._id);
    const payments = await Payment.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['captured', 'authorized', 'refunded'] },
    })
      .select('bookingId amount status')
      .lean();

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

    bookings.forEach((booking) => {
      const eventId = booking.eventId.toString();
      const perf = eventPerformanceMap.get(eventId);
      if (perf) {
        perf.ticketsSold += booking.items.reduce((sum, item) => sum + item.quantity, 0);
      }
    });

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

const organizerAttendeesQuerySchema = z.object({
  eventId: z.string().optional(),
  ticketTypeId: z.string().optional(),
  status: z.enum(['valid', 'checked_in', 'cancelled', 'expired']).optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

organizerRouter.get(
  '/attendees',
  asyncHandler(async (req, res) => {
    const parsedQuery = organizerAttendeesQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid attendee query parameters',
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

    const { eventId, ticketTypeId, status, search, page, limit } = parsedQuery.data;

    if (eventId && !Types.ObjectId.isValid(eventId)) {
      throw new ApiError(400, 'Invalid event ID');
    }
    if (ticketTypeId && !Types.ObjectId.isValid(ticketTypeId)) {
      throw new ApiError(400, 'Invalid ticket category ID');
    }

    const ownedEventIds = events.map((e) => e._id);
    if (eventId && !ownedEventIds.some((id) => id.toString() === eventId)) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    if (ownedEventIds.length === 0) {
      return sendResponse(
        res,
        200,
        'Organizer attendees retrieved successfully',
        { attendees: [], events: [], ticketCategories: [] },
        { page, limit, total: 0, totalPages: 0 }
      );
    }

    const ticketCategories = await TicketType.find({
      eventId: eventId ? new Types.ObjectId(eventId) : { $in: ownedEventIds },
    })
      .select('name eventId')
      .sort({ name: 1 })
      .lean();

    const filter: Record<string, unknown> = {
      eventId: eventId ? new Types.ObjectId(eventId) : { $in: ownedEventIds },
    };
    if (ticketTypeId) {
      filter.ticketTypeId = new Types.ObjectId(ticketTypeId);
    }
    if (status) {
      filter.status = status;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const matchingBookings = await Booking.find({
        eventId: filter.eventId,
        bookingReference: regex,
      })
        .select('_id')
        .limit(50)
        .lean();

      filter.$or = [
        { attendeeName: regex },
        { attendeeEmail: regex },
        { ticketCode: regex },
        ...(matchingBookings.length > 0
          ? [{ bookingId: { $in: matchingBookings.map((b) => b._id) } }]
          : []),
      ];
    }

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('eventId', 'title slug startDate')
        .populate('ticketTypeId', 'name')
        .populate('bookingId', 'bookingReference status')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<{
          _id: Types.ObjectId;
          ticketCode: string;
          attendeeName: string;
          attendeeEmail: string;
          status: 'valid' | 'checked_in' | 'cancelled' | 'expired';
          checkedInAt?: Date;
          createdAt: Date;
          eventId: { _id: Types.ObjectId; title: string; slug: string; startDate?: Date } | null;
          ticketTypeId: { _id: Types.ObjectId; name: string } | null;
          bookingId: { _id: Types.ObjectId; bookingReference: string; status: string } | null;
        }[]>(),
      Ticket.countDocuments(filter),
    ]);

    const attendees = tickets.map((t) => ({
      _id: t._id.toString(),
      ticketCode: t.ticketCode,
      attendeeName: t.attendeeName,
      attendeeEmail: t.attendeeEmail,
      status: t.status,
      checkedInAt: t.checkedInAt ?? null,
      createdAt: t.createdAt,
      event: t.eventId
        ? {
            _id: t.eventId._id.toString(),
            title: t.eventId.title,
            slug: t.eventId.slug,
            startDate: t.eventId.startDate,
          }
        : null,
      ticketCategory: t.ticketTypeId
        ? {
            _id: t.ticketTypeId._id.toString(),
            name: t.ticketTypeId.name,
          }
        : null,
      booking: t.bookingId
        ? {
            _id: t.bookingId._id.toString(),
            bookingReference: t.bookingId.bookingReference,
            status: t.bookingId.status,
          }
        : null,
    }));

    sendResponse(
      res,
      200,
      'Organizer attendees retrieved successfully',
      {
        attendees,
        events,
        ticketCategories: ticketCategories.map((c) => ({
          _id: c._id.toString(),
          name: c.name,
          eventId: c.eventId.toString(),
        })),
      },
      { page, limit, total, totalPages: Math.ceil(total / limit) }
    );
  })
);

const maskEmail = (email: string): string => {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
};

const escapeCsvCell = (raw: string): string => {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};

organizerRouter.get(
  '/attendees/export',
  asyncHandler(async (req, res) => {
    const parsedQuery = organizerAttendeesQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid attendee export parameters',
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

    const events = await Event.find({ organizerId: organizer._id }).select('_id').lean();
    const ownedEventIds = events.map((e) => e._id);

    const { eventId, ticketTypeId, status, search } = parsedQuery.data;
    if (eventId && !Types.ObjectId.isValid(eventId)) {
      throw new ApiError(400, 'Invalid event ID');
    }
    if (ticketTypeId && !Types.ObjectId.isValid(ticketTypeId)) {
      throw new ApiError(400, 'Invalid ticket category ID');
    }
    if (eventId && !ownedEventIds.some((id) => id.toString() === eventId)) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    const header = [
      'Ticket Code',
      'Attendee Name',
      'Email (Masked)',
      'Event',
      'Ticket Category',
      'Booking Reference',
      'Status',
      'Checked In At',
    ]
      .map(escapeCsvCell)
      .join(',');

    if (ownedEventIds.length === 0) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="eventora-attendees.csv"');
      return res.status(200).send(`${header}\n`);
    }

    const filter: Record<string, unknown> = {
      eventId: eventId ? new Types.ObjectId(eventId) : { $in: ownedEventIds },
    };
    if (ticketTypeId) filter.ticketTypeId = new Types.ObjectId(ticketTypeId);
    if (status) filter.status = status;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const matchingBookings = await Booking.find({
        eventId: filter.eventId,
        bookingReference: regex,
      })
        .select('_id')
        .limit(50)
        .lean();

      filter.$or = [
        { attendeeName: regex },
        { attendeeEmail: regex },
        { ticketCode: regex },
        ...(matchingBookings.length > 0
          ? [{ bookingId: { $in: matchingBookings.map((b) => b._id) } }]
          : []),
      ];
    }

    const tickets = await Ticket.find(filter)
      .populate('eventId', 'title')
      .populate('ticketTypeId', 'name')
      .populate('bookingId', 'bookingReference')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean<{
        ticketCode: string;
        attendeeName: string;
        attendeeEmail: string;
        status: string;
        checkedInAt?: Date;
        eventId: { title: string } | null;
        ticketTypeId: { name: string } | null;
        bookingId: { bookingReference: string } | null;
      }[]>();

    const rows = tickets.map((t) =>
      [
        t.ticketCode,
        t.attendeeName,
        maskEmail(t.attendeeEmail),
        t.eventId?.title ?? 'Unknown Event',
        t.ticketTypeId?.name ?? 'Ticket',
        t.bookingId?.bookingReference ?? '',
        t.status,
        t.checkedInAt ? new Date(t.checkedInAt).toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    await AuditLog.create({
      actorId: userId,
      action: 'organizer.attendees_exported',
      entityType: 'Organizer',
      entityId: organizer._id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        exportedCount: rows.length,
        eventId: eventId ?? 'all',
        status: status ?? 'all',
      },
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="eventora-attendees.csv"');
    res.status(200).send([header, ...rows].join('\n'));
  })
);

const analyticsQuerySchema = z.object({
  granularity: z.enum(['daily', 'weekly', 'monthly']).default('daily'),
  eventId: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

const getBucketKey = (date: Date, granularity: 'daily' | 'weekly' | 'monthly'): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  if (granularity === 'daily') return `${year}-${month}-${day}`;
  if (granularity === 'monthly') return `${year}-${month}`;

  // ISO week key
  const temp = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const weekYear = temp.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${weekYear}-W${String(weekNo).padStart(2, '0')}`;
};

organizerRouter.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const parsedQuery = analyticsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid analytics query parameters',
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

    const { granularity, eventId, from, to } = parsedQuery.data;
    if (eventId && !Types.ObjectId.isValid(eventId)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    const events = await Event.find({ organizerId: organizer._id })
      .select('title slug startDate')
      .sort({ startDate: -1 })
      .lean();
    const ownedEventIds = events.map((e) => e._id);

    if (eventId && !ownedEventIds.some((id) => id.toString() === eventId)) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();
    const defaultDays = granularity === 'monthly' ? 180 : granularity === 'weekly' ? 84 : 30;
    const startDate = from
      ? new Date(`${from}T00:00:00.000Z`)
      : new Date(endDate.getTime() - defaultDays * 86_400_000);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate > endDate) {
      throw new ApiError(400, 'Invalid date range');
    }

    const targetEventIds = eventId ? [new Types.ObjectId(eventId)] : ownedEventIds;
    if (targetEventIds.length === 0) {
      return sendResponse(res, 200, 'Organizer analytics retrieved successfully', {
        summary: {
          grossRevenue: 0,
          refundedAmount: 0,
          netRevenue: 0,
          ticketsSold: 0,
          completedBookings: 0,
          currency: 'INR',
        },
        revenueSeries: [],
        salesTrends: [],
        categoryBreakdown: [],
        conversion: {
          reliableImpressionTracking: false,
          trackedCustomerViews: 0,
          completedBookings: 0,
          note: 'Only unique logged-in customer views are recorded; anonymous event page impressions are not tracked yet.',
        },
        events,
      });
    }

    const bookings = await Booking.find({
      eventId: { $in: targetEventIds },
      createdAt: { $gte: startDate, $lte: endDate },
    })
      .populate('eventId', 'title')
      .populate('items.ticketTypeId', 'name')
      .lean<{
        _id: Types.ObjectId;
        status: string;
        currency: string;
        createdAt: Date;
        eventId: { _id: Types.ObjectId; title: string } | null;
        items: Array<{
          ticketTypeId: { _id: Types.ObjectId; name: string } | null;
          quantity: number;
          unitPrice: number;
        }>;
      }[]>();

    const bookingIds = bookings.map((b) => b._id);
    const [payments, refunds, trackedCustomerViews] = await Promise.all([
      bookingIds.length > 0
        ? Payment.find({
            bookingId: { $in: bookingIds },
            status: { $in: ['captured', 'authorized', 'refunded'] },
          })
            .select('amount currency status createdAt')
            .lean()
        : [],
      bookingIds.length > 0
        ? Refund.find({
            bookingId: { $in: bookingIds },
            status: 'processed',
          })
            .select('amount createdAt')
            .lean()
        : [],
      RecentlyViewedEvent.countDocuments({
        eventId: { $in: targetEventIds },
        viewedAt: { $gte: startDate, $lte: endDate },
      }),
    ]);

    const revenueMap = new Map<string, { gross: number; refunded: number; net: number }>();
    let grossRevenue = 0;
    let refundedAmount = 0;

    payments.forEach((p) => {
      const bucket = getBucketKey(new Date(p.createdAt), granularity);
      const entry = revenueMap.get(bucket) ?? { gross: 0, refunded: 0, net: 0 };
      if (p.status === 'refunded') {
        entry.refunded += p.amount;
        refundedAmount += p.amount;
      } else {
        entry.gross += p.amount;
        grossRevenue += p.amount;
      }
      entry.net = entry.gross - entry.refunded;
      revenueMap.set(bucket, entry);
    });

    refunds.forEach((r) => {
      const bucket = getBucketKey(new Date(r.createdAt), granularity);
      const entry = revenueMap.get(bucket) ?? { gross: 0, refunded: 0, net: 0 };
      entry.refunded += r.amount;
      entry.net = entry.gross - entry.refunded;
      refundedAmount += r.amount;
      revenueMap.set(bucket, entry);
    });

    const salesTrendMap = new Map<string, { tickets: number; bookings: number }>();
    const categoryMap = new Map<
      string,
      {
        eventId: string;
        eventTitle: string;
        categoryName: string;
        ticketsSold: number;
        revenue: number;
      }
    >();

    let ticketsSold = 0;
    let completedBookings = 0;

    bookings.forEach((b) => {
      if (b.status !== 'confirmed') return;
      completedBookings += 1;
      const bucket = getBucketKey(new Date(b.createdAt), granularity);
      const trend = salesTrendMap.get(bucket) ?? { tickets: 0, bookings: 0 };
      trend.bookings += 1;

      b.items.forEach((item) => {
        const qty = item.quantity;
        const itemRevenue = item.quantity * item.unitPrice;
        ticketsSold += qty;
        trend.tickets += qty;

        const evId = b.eventId?._id.toString() ?? 'unknown';
        const evTitle = b.eventId?.title ?? 'Unknown Event';
        const catId = item.ticketTypeId?._id.toString() ?? 'unknown';
        const catName = item.ticketTypeId?.name ?? 'General';
        const mapKey = `${evId}:${catId}`;
        const existing = categoryMap.get(mapKey) ?? {
          eventId: evId,
          eventTitle: evTitle,
          categoryName: catName,
          ticketsSold: 0,
          revenue: 0,
        };
        existing.ticketsSold += qty;
        existing.revenue += itemRevenue;
        categoryMap.set(mapKey, existing);
      });

      salesTrendMap.set(bucket, trend);
    });

    const revenueSeries = Array.from(revenueMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, vals]) => ({ period, ...vals }));

    const salesTrends = Array.from(salesTrendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, vals]) => ({ period, ...vals }));

    const categoryBreakdown = Array.from(categoryMap.values()).sort(
      (a, b) => b.ticketsSold - a.ticketsSold
    );

    sendResponse(res, 200, 'Organizer analytics retrieved successfully', {
      summary: {
        grossRevenue,
        refundedAmount,
        netRevenue: grossRevenue - refundedAmount,
        ticketsSold,
        completedBookings,
        currency: payments[0]?.currency ?? bookings[0]?.currency ?? 'INR',
      },
      revenueSeries,
      salesTrends,
      categoryBreakdown,
      conversion: {
        reliableImpressionTracking: false,
        trackedCustomerViews,
        completedBookings,
        note: 'Only unique logged-in customer views (RecentlyViewedEvent) are tracked; anonymous page impressions are not recorded yet, so conversion rate is omitted.',
      },
      events,
    });
  })
);
