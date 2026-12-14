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

    const totalRevenue = bookings.reduce((sum, b) => sum + b.totalAmount, 0);
    const totalTicketsSold = bookings.reduce(
      (sum, b) => sum + b.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    );

    sendResponse(res, 200, 'Organizer dashboard retrieved', {
      organizer,
      totalEvents: events.length,
      totalBookings: bookings.length,
      totalRevenue,
      totalTicketsSold,
    });
  })
);

organizerRouter.get(
  '/events',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    const organizer = await Organizer.findOne({ ownerId: req.user?.userId }).select('_id').lean();
    if (!organizer) {
      return sendResponse(res, 200, 'Organizer events retrieved', []);
    }
    const events = await Event.find({ organizerId: organizer._id })
      .sort({ createdAt: -1 })
      .lean();
    sendResponse(res, 200, 'Organizer events retrieved', events);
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

    const [totalEvents, publishedEvents, draftEvents, pendingApprovalEvents, confirmedBookings] =
      await Promise.all([
        Event.countDocuments({ organizerId }),
        Event.countDocuments({ organizerId, status: 'published' }),
        Event.countDocuments({ organizerId, status: 'draft' }),
        Event.countDocuments({ organizerId, approvalStatus: 'pending' }),
        Booking.find({ eventId: { $in: eventIds }, status: 'confirmed' })
          .select('items')
          .lean(),
      ]);

    const totalTicketsSold = confirmedBookings.reduce(
      (sum, b) => sum + b.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
      0
    );

    sendResponse(res, 200, 'Organizer stats retrieved successfully', {
      totalEvents,
      publishedEvents,
      draftEvents,
      pendingApprovalEvents,
      totalTicketsSold,
    });
  })
);