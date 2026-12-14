import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Booking } from '../bookings/booking.model';
import { Event } from '../events/event.model';
import { Organizer } from '../organizers/organizer.model';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Booking } from '../bookings/booking.model';
import { Event } from '../events/event.model';
import { User } from '../users/user.model';

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeRoles('admin'));

adminRouter.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [totalUsers, verifiedOrganizers, totalEvents, publishedEvents, confirmedBookings] =
      await Promise.all([
        User.countDocuments(),
        Organizer.countDocuments({ verificationStatus: 'verified' }),
        Event.countDocuments(),
        Event.countDocuments({ status: 'published' }),
        Booking.find({ status: 'confirmed' }).select('totalAmount').lean(),
      ]);

    const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalAmount, 0);

    sendResponse(res, 200, 'Admin dashboard retrieved', {
      totalUsers,
      verifiedOrganizers,
      totalEvents,
      publishedEvents,
      totalBookings: confirmedBookings.length,
      totalRevenue,
    });
  })
);

adminRouter.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).limit(100).lean();
    sendResponse(res, 200, 'Users retrieved', users);
  })
);

adminRouter.get(
  '/events',
  asyncHandler(async (_req, res) => {
    const events = await Event.find()
      .populate('organizerId', 'organizationName verificationStatus')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendResponse(res, 200, 'Events retrieved', events);
  })
);

adminRouter.get(
  '/bookings',
  asyncHandler(async (_req, res) => {
    const bookings = await Booking.find()
      .populate('userId', 'name email')
      .populate('eventId', 'title slug')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    sendResponse(res, 200, 'Bookings retrieved', bookings);
  })
);

adminRouter.get(
  '/reports',
  asyncHandler(async (_req, res) => {
    const revenueByStatus = await Booking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
    ]);
    sendResponse(res, 200, 'Reports retrieved', { revenueByStatus });
  })
);
adminRouter.get(
  '/stats/registered-users',
  authenticate,
  authorizeRoles('admin'),
  asyncHandler(async (_req, res) => {
<<<<<<< HEAD
    const [count, organizerCount, eventCount, bookingCount] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'organizer' }),
      Event.countDocuments({}),
      Booking.countDocuments({}),
=======
    const [count, organizerCount, eventCount, publishedEventCount] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'organizer' }),
      Event.countDocuments({}),
      Event.countDocuments({ status: 'published' }),
>>>>>>> origin/main
    ]);

    sendResponse(res, 200, 'Registered account counts retrieved successfully', {
      count,
      organizerCount,
      eventCount,
<<<<<<< HEAD
      bookingCount,
=======
      publishedEventCount,
>>>>>>> origin/main
    });
  })
);
