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
  body: z.object({
    ticketCode: z.string().min(1),
  }),
});

checkinRouter.post(
  '/verify',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(verifyCheckinSchema),
  asyncHandler(async (req, res) => {
    const ticket = await Ticket.findOne({ ticketCode: req.body.ticketCode });
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    if (ticket.status === 'checked_in') {
      throw new ApiError(409, 'Ticket has already been checked in');
    }

    if (ticket.status !== 'valid') {
      throw new ApiError(400, `Ticket cannot be checked in (status: ${ticket.status})`);
    }

    ticket.status = 'checked_in';
    ticket.checkedInAt = new Date();
    ticket.checkedInBy = req.user?.userId as unknown as typeof ticket.checkedInBy;
    await ticket.save();

    sendResponse(res, 200, 'Ticket checked in successfully', ticket);
  })
);

checkinRouter.get(
  '/history',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (_req, res) => {
    const history = await Ticket.find({ status: 'checked_in' })
      .select('ticketCode attendeeName attendeeEmail checkedInAt eventId')
      .sort({ checkedInAt: -1 })
      .limit(100)
      .lean();
    sendResponse(res, 200, 'Check-in history retrieved', history);
  })
);
