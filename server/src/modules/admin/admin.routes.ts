import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Booking } from '../bookings/booking.model';
import { Event } from '../events/event.model';
import { User } from '../users/user.model';

export const adminRouter = Router();

adminRouter.get(
  '/stats/registered-users',
  authenticate,
  authorizeRoles('admin'),
  asyncHandler(async (_req, res) => {
    const [count, organizerCount, eventCount, bookingCount] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'organizer' }),
      Event.countDocuments({}),
      Booking.countDocuments({}),
    ]);

    sendResponse(res, 200, 'Registered account counts retrieved successfully', {
      count,
      organizerCount,
      eventCount,
      bookingCount,
    });
  })
);
