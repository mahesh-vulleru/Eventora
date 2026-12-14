import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { Organizer } from './organizer.model';
import { OrganizerMember } from './organizerMember.model';
import { Event } from '../events/event.model';
import { Types } from 'mongoose';

export const organizerRouter = Router();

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

    const [totalEvents, publishedEvents, draftEvents] = await Promise.all([
      Event.countDocuments({ organizerId }),
      Event.countDocuments({ organizerId, status: 'published' }),
      Event.countDocuments({ organizerId, status: 'draft' }),
    ]);

    sendResponse(res, 200, 'Organizer stats retrieved successfully', {
      totalEvents,
      publishedEvents,
      draftEvents,
    });
  })
);