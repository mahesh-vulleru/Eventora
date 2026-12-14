import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { AuditLog } from '../auth/auditLog.model';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Booking } from '../bookings/booking.model';
import { Event } from '../events/event.model';
import { Organizer } from '../organizers/organizer.model';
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
  '/analytics/user-registrations',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const startMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );
    const nextMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
    );

    const monthlyCounts = await User.aggregate<{ _id: string; registrations: number }>([
      {
        $match: {
          role: 'customer',
          createdAt: { $gte: startMonth, $lt: nextMonthStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' } },
          registrations: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const countByMonth = new Map(monthlyCounts.map(({ _id, registrations }) => [_id, registrations]));
    const months = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(
        Date.UTC(startMonth.getUTCFullYear(), startMonth.getUTCMonth() + index, 1)
      );
      const monthKey = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(monthDate);

      return { month: monthKey, label, registrations: countByMonth.get(monthKey) ?? 0 };
    });

    sendResponse(res, 200, 'Monthly customer registrations retrieved successfully', { months });
  })
);

adminRouter.get(
  '/activities/recent',
  asyncHandler(async (_req, res) => {
    const auditLogs = await AuditLog.find()
      .select('action entityType createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const activities = auditLogs.map((log) => ({
      id: String(log._id),
      description: `${log.action} ${log.entityType}`,
      type: log.entityType,
      timestamp: log.createdAt,
    }));

    sendResponse(res, 200, 'Recent platform activities retrieved successfully', activities);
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
    const [count, organizerCount, eventCount, bookingCount, publishedEventCount, activeCustomerCount] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'organizer' }),
      Event.countDocuments({}),
      Booking.countDocuments({}),
      Event.countDocuments({ status: 'published' }),
      User.countDocuments({ role: 'customer', isActive: true }),
    ]);

    sendResponse(res, 200, 'Registered account counts retrieved successfully', {
      count,
      organizerCount,
      eventCount,
      bookingCount,
      publishedEventCount,
      activeCustomerCount,
    });
  })
);
