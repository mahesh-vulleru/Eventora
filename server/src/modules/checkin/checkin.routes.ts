import { Request, Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { AuditLog } from '../auth/auditLog.model';
import { Event } from '../events/event.model';
import { Organizer } from '../organizers/organizer.model';
import { OrganizerMember } from '../organizers/organizerMember.model';
import { Ticket } from '../tickets/ticket.model';

export const checkinRouter = Router();

const statsQuerySchema = z.object({
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840).default(0),
});

const getUtcDayWindow = (tzOffsetMinutes: number): { startOfDay: Date; endOfDay: Date } => {
  const offsetMs = tzOffsetMinutes * 60_000;
  const localNow = new Date(Date.now() - offsetMs);
  const localMidnightUtcMs = Date.UTC(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate()
  );
  const startOfDay = new Date(localMidnightUtcMs + offsetMs);
  const endOfDay = new Date(startOfDay.getTime() + 86_400_000);
  return { startOfDay, endOfDay };
};

const resolveOrganizerId = async (userId: string): Promise<Types.ObjectId | null> => {
  const objectUserId = new Types.ObjectId(userId);
  const member = await OrganizerMember.findOne({
    userId: objectUserId,
    status: 'active',
  })
    .select('organizerId')
    .lean();
  if (member) return member.organizerId;

  const organizer = await Organizer.findOne({ ownerId: objectUserId }).select('_id').lean();
  return organizer?._id ?? null;
};

checkinRouter.get(
  '/stats',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    const parsedQuery = statsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid check-in stats query parameters',
        parsedQuery.error.flatten().fieldErrors
      );
    }

    const { tzOffsetMinutes } = parsedQuery.data;
    const { startOfDay, endOfDay } = getUtcDayWindow(tzOffsetMinutes);

    let eventFilter: Record<string, unknown> = {};
    if (req.user?.role === 'organizer') {
      const organizerId = await resolveOrganizerId(req.user.userId);
      if (!organizerId) {
        return sendResponse(res, 200, 'Check-in statistics retrieved', {
          checkInsToday: 0,
          totalCheckedIn: 0,
          totalValidTickets: 0,
          windowStart: startOfDay.toISOString(),
          windowEnd: endOfDay.toISOString(),
          tzOffsetMinutes,
        });
      }
      const events = await Event.find({ organizerId }).select('_id').lean();
      if (events.length === 0) {
        return sendResponse(res, 200, 'Check-in statistics retrieved', {
          checkInsToday: 0,
          totalCheckedIn: 0,
          totalValidTickets: 0,
          windowStart: startOfDay.toISOString(),
          windowEnd: endOfDay.toISOString(),
          tzOffsetMinutes,
        });
      }
      eventFilter = { eventId: { $in: events.map((e) => e._id) } };
    }

    const [checkInsToday, totalCheckedIn, totalValidTickets] = await Promise.all([
      Ticket.countDocuments({
        ...eventFilter,
        status: 'checked_in',
        checkedInAt: { $gte: startOfDay, $lt: endOfDay },
      }),
      Ticket.countDocuments({
        ...eventFilter,
        status: 'checked_in',
      }),
      Ticket.countDocuments({
        ...eventFilter,
        status: { $in: ['valid', 'checked_in'] },
      }),
    ]);

    sendResponse(res, 200, 'Check-in statistics retrieved', {
      checkInsToday,
      totalCheckedIn,
      totalValidTickets,
      windowStart: startOfDay.toISOString(),
      windowEnd: endOfDay.toISOString(),
      tzOffsetMinutes,
    });
  })
);

const verifyCheckinSchema = z.object({
  body: z
    .object({
      ticketCode: z.string().trim().min(1).optional(),
      qrPayload: z.string().trim().min(1).optional(),
      eventId: z.string().trim().optional(),
      method: z.enum(['qr', 'manual']).default('qr'),
    })
    .refine((data) => Boolean(data.ticketCode || data.qrPayload), {
      message: 'Either ticketCode or qrPayload is required',
      path: ['ticketCode'],
    }),
});

const extractTicketCode = (ticketCode?: string, qrPayload?: string): string => {
  if (ticketCode) return ticketCode.trim();
  if (!qrPayload) return '';
  try {
    const parsed = JSON.parse(qrPayload) as { ticketCode?: unknown };
    if (typeof parsed?.ticketCode === 'string' && parsed.ticketCode.trim()) {
      return parsed.ticketCode.trim();
    }
  } catch {
    // qrPayload may already be a raw ticket code string
  }
  return qrPayload.trim();
};

const logCheckinAttempt = async (
  req: Request,
  result: 'success' | 'duplicate' | 'invalid_status' | 'not_found' | 'unauthorized_event',
  metadata: Record<string, unknown>,
  entityId?: Types.ObjectId
): Promise<void> => {
  await AuditLog.create({
    actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
    action: 'checkin.attempt',
    entityType: 'Ticket',
    entityId,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
    metadata: { result, ...metadata },
  });
};

const handleCheckin = asyncHandler(async (req, res) => {
  const { ticketCode: rawCode, qrPayload, eventId: expectedEventId, method } = req.body as {
    ticketCode?: string;
    qrPayload?: string;
    eventId?: string;
    method?: 'qr' | 'manual';
  };
  const resolvedCode = extractTicketCode(rawCode, qrPayload);
  if (!resolvedCode) {
    throw new ApiError(400, 'A valid ticket code or QR payload is required');
  }

  let ownedEventIds: Types.ObjectId[] | null = null;
  if (req.user?.role === 'organizer') {
    const organizerId = await resolveOrganizerId(req.user.userId);
    if (!organizerId) {
      throw new ApiError(403, 'Organizer profile required');
    }
    const events = await Event.find({ organizerId }).select('_id').lean();
    ownedEventIds = events.map((e) => e._id);
  }

  const ticket = await Ticket.findOne({ ticketCode: resolvedCode })
    .populate('eventId', 'title slug')
    .populate('ticketTypeId', 'name');

  if (!ticket) {
    await logCheckinAttempt(req, 'not_found', { ticketCode: resolvedCode, method });
    throw new ApiError(404, `Ticket "${resolvedCode}" not found`);
  }

  const ticketEventId =
    ticket.eventId && typeof ticket.eventId === 'object' && '_id' in ticket.eventId
      ? (ticket.eventId as { _id: Types.ObjectId })._id
      : (ticket.eventId as Types.ObjectId);

  if (
    ownedEventIds &&
    !ownedEventIds.some((id) => id.toString() === ticketEventId.toString())
  ) {
    await logCheckinAttempt(
      req,
      'unauthorized_event',
      { ticketCode: resolvedCode, method, ticketEventId: ticketEventId.toString() },
      ticket._id
    );
    throw new ApiError(403, 'This ticket does not belong to your events');
  }

  if (expectedEventId && ticketEventId.toString() !== expectedEventId) {
    await logCheckinAttempt(
      req,
      'unauthorized_event',
      { ticketCode: resolvedCode, method, expectedEventId, ticketEventId: ticketEventId.toString() },
      ticket._id
    );
    throw new ApiError(400, 'Ticket belongs to a different event');
  }

  if (ticket.status === 'checked_in') {
    await logCheckinAttempt(
      req,
      'duplicate',
      { ticketCode: resolvedCode, method, checkedInAt: ticket.checkedInAt },
      ticket._id
    );
    throw new ApiError(
      409,
      ticket.checkedInAt
        ? `Duplicate check-in rejected: ticket already checked in at ${ticket.checkedInAt.toISOString()}`
        : 'Duplicate check-in rejected: ticket has already been checked in'
    );
  }

  if (ticket.status !== 'valid') {
    await logCheckinAttempt(
      req,
      'invalid_status',
      { ticketCode: resolvedCode, method, status: ticket.status },
      ticket._id
    );
    throw new ApiError(400, `Ticket cannot be checked in (status: ${ticket.status})`);
  }

  const checkedInTicket = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'valid' },
    {
      $set: {
        status: 'checked_in',
        checkedInAt: new Date(),
        checkedInBy: new Types.ObjectId(req.user!.userId),
      },
    },
    { new: true }
  )
    .populate('eventId', 'title slug')
    .populate('ticketTypeId', 'name')
    .lean();

  if (!checkedInTicket) {
    await logCheckinAttempt(req, 'duplicate', { ticketCode: resolvedCode, method }, ticket._id);
    throw new ApiError(409, 'Duplicate check-in rejected: ticket was just checked in');
  }

  await logCheckinAttempt(
    req,
    'success',
    { ticketCode: resolvedCode, method, eventId: ticketEventId.toString() },
    ticket._id
  );

  sendResponse(res, 200, 'Ticket checked in successfully', checkedInTicket);
});

checkinRouter.post(
  '/verify',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(verifyCheckinSchema),
  handleCheckin
);

checkinRouter.post(
  '/scan',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(verifyCheckinSchema),
  handleCheckin
);

checkinRouter.get(
  '/reports',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    const requestedEventId =
      typeof req.query.eventId === 'string' && req.query.eventId.trim()
        ? req.query.eventId.trim()
        : undefined;

    if (requestedEventId && !Types.ObjectId.isValid(requestedEventId)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    let eventsQuery: Record<string, unknown> = {};
    if (req.user?.role === 'organizer') {
      const organizerId = await resolveOrganizerId(req.user.userId);
      if (!organizerId) {
        return sendResponse(res, 200, 'Check-in report retrieved', {
          summary: { totalEligible: 0, checkedIn: 0, remaining: 0, cancelledOrExpired: 0, checkInRate: 0 },
          events: [],
          eventBreakdown: [],
          recentAttempts: [],
        });
      }
      eventsQuery = { organizerId };
    }

    const events = await Event.find(eventsQuery)
      .select('title slug startDate status')
      .sort({ startDate: -1 })
      .lean();

    const ownedEventIds = events.map((e) => e._id);
    if (
      requestedEventId &&
      !ownedEventIds.some((id) => id.toString() === requestedEventId)
    ) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    const targetEventIds = requestedEventId
      ? [new Types.ObjectId(requestedEventId)]
      : ownedEventIds;

    if (targetEventIds.length === 0) {
      return sendResponse(res, 200, 'Check-in report retrieved', {
        summary: { totalEligible: 0, checkedIn: 0, remaining: 0, cancelledOrExpired: 0, checkInRate: 0 },
        events,
        eventBreakdown: [],
        recentAttempts: [],
      });
    }

    const grouped = await Ticket.aggregate<{
      _id: { eventId: Types.ObjectId; status: string };
      count: number;
    }>([
      { $match: { eventId: { $in: targetEventIds } } },
      { $group: { _id: { eventId: '$eventId', status: '$status' }, count: { $sum: 1 } } },
    ]);

    const statsByEvent = new Map<
      string,
      { valid: number; checkedIn: number; cancelledOrExpired: number }
    >();
    targetEventIds.forEach((id) => {
      statsByEvent.set(id.toString(), { valid: 0, checkedIn: 0, cancelledOrExpired: 0 });
    });

    grouped.forEach((row) => {
      const entry = statsByEvent.get(row._id.eventId.toString());
      if (!entry) return;
      if (row._id.status === 'checked_in') entry.checkedIn += row.count;
      else if (row._id.status === 'valid') entry.valid += row.count;
      else entry.cancelledOrExpired += row.count;
    });

    let totalCheckedIn = 0;
    let totalRemaining = 0;
    let totalCancelledOrExpired = 0;

    const eventBreakdown = events
      .filter((ev) => !requestedEventId || ev._id.toString() === requestedEventId)
      .map((ev) => {
        const counts = statsByEvent.get(ev._id.toString()) ?? {
          valid: 0,
          checkedIn: 0,
          cancelledOrExpired: 0,
        };
        const totalEligible = counts.valid + counts.checkedIn;
        const checkInRate =
          totalEligible > 0 ? Math.round((counts.checkedIn / totalEligible) * 100) : 0;

        totalCheckedIn += counts.checkedIn;
        totalRemaining += counts.valid;
        totalCancelledOrExpired += counts.cancelledOrExpired;

        return {
          eventId: ev._id.toString(),
          title: ev.title,
          startDate: ev.startDate,
          totalEligible,
          checkedIn: counts.checkedIn,
          remaining: counts.valid,
          cancelledOrExpired: counts.cancelledOrExpired,
          checkInRate,
        };
      });

    const totalEligible = totalCheckedIn + totalRemaining;
    const checkInRate = totalEligible > 0 ? Math.round((totalCheckedIn / totalEligible) * 100) : 0;

    const recentAttempts = await AuditLog.find({
      action: 'checkin.attempt',
      ...(req.user?.role === 'organizer' ? { actorId: new Types.ObjectId(req.user.userId) } : {}),
    })
      .select('metadata createdAt')
      .sort({ createdAt: -1 })
      .limit(15)
      .lean();

    sendResponse(res, 200, 'Check-in report retrieved', {
      summary: {
        totalEligible,
        checkedIn: totalCheckedIn,
        remaining: totalRemaining,
        cancelledOrExpired: totalCancelledOrExpired,
        checkInRate,
      },
      events,
      eventBreakdown,
      recentAttempts,
    });
  })
);

checkinRouter.get(
  '/history',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    let filter: Record<string, unknown> = { status: 'checked_in' };
    if (req.user?.role === 'organizer') {
      const organizerId = await resolveOrganizerId(req.user.userId);
      if (!organizerId) {
        return sendResponse(res, 200, 'Check-in history retrieved', []);
      }
      const events = await Event.find({ organizerId }).select('_id').lean();
      filter = { status: 'checked_in', eventId: { $in: events.map((e) => e._id) } };
    }

    const history = await Ticket.find(filter)
      .populate('eventId', 'title')
      .populate('ticketTypeId', 'name')
      .select('ticketCode attendeeName attendeeEmail checkedInAt eventId ticketTypeId')
      .sort({ checkedInAt: -1 })
      .limit(100)
      .lean();
    sendResponse(res, 200, 'Check-in history retrieved', history);
  })
);
