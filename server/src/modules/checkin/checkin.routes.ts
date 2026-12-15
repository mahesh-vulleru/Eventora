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

const handleVerify = asyncHandler(async (req, res) => {
  let rawCode = String(req.body.ticketCode ?? '').trim();
  if (rawCode.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawCode) as { ticketCode?: string };
      if (parsed.ticketCode) rawCode = parsed.ticketCode;
    } catch {
      // use rawCode as-is
    }
  }

  const existing = await Ticket.findOne({ ticketCode: rawCode }).lean();
  if (!existing) {
    throw new ApiError(404, 'Ticket not found');
  }
  if (existing.status === 'checked_in') {
    throw new ApiError(409, 'Ticket has already been checked in');
  }
  if (existing.status !== 'valid') {
    throw new ApiError(400, `Ticket cannot be checked in (status: ${existing.status})`);
  }

  // Atomic check-in to prevent concurrent duplicate scans
  const updated = await Ticket.findOneAndUpdate(
    { _id: existing._id, status: 'valid' },
    {
      $set: {
        status: 'checked_in',
        checkedInAt: new Date(),
        checkedInBy: req.user?.userId,
      },
    },
    { new: true }
  )
    .populate('eventId', 'title')
    .populate('ticketTypeId', 'name')
    .lean();

  if (!updated) {
    throw new ApiError(409, 'Ticket has already been checked in');
  }

  sendResponse(res, 200, 'Ticket checked in successfully', updated);
});

checkinRouter.post(
  '/verify',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(verifyCheckinSchema),
  handleVerify
);

checkinRouter.post(
  '/scan',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(verifyCheckinSchema),
  handleVerify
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
