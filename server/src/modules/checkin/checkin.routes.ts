import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Ticket } from '../tickets/ticket.model';

export const checkinRouter = Router();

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
