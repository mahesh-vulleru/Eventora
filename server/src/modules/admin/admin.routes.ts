import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { AuditLog } from '../auth/auditLog.model';
import { ApiError } from '../../utils/ApiError';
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
  asyncHandler(async (req, res) => {
    const requestedPage = Number(req.query.page ?? 1);
    const requestedLimit = Number(req.query.limit ?? 10);
    if (!Number.isInteger(requestedPage) || requestedPage < 1) {
      throw new ApiError(400, 'Page must be a positive integer');
    }
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      throw new ApiError(400, 'Limit must be an integer between 1 and 100');
    }

    if (req.query.search !== undefined && typeof req.query.search !== 'string') {
      throw new ApiError(400, 'Search must be a single text value');
    }
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search.length > 100) {
      throw new ApiError(400, 'Search must be 100 characters or fewer');
    }
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const customerFilter = search
      ? {
          role: 'customer' as const,
          $or: [
            { name: { $regex: escapedSearch, $options: 'i' } },
            { email: { $regex: escapedSearch, $options: 'i' } },
          ],
        }
      : { role: 'customer' as const };

    const [customers, total] = await Promise.all([
      User.find(customerFilter)
        .select('name email isActive createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip((requestedPage - 1) * requestedLimit)
        .limit(requestedLimit)
        .lean(),
      User.countDocuments(customerFilter),
    ]);

    sendResponse(res, 200, 'Customers retrieved successfully', {
      customers: customers.map((customer) => ({
        id: String(customer._id),
        name: customer.name,
        email: customer.email,
        isActive: Boolean(customer.isActive),
        registeredAt: customer.createdAt,
      })),
      pagination: {
        page: requestedPage,
        limit: requestedLimit,
        total,
        totalPages: Math.ceil(total / requestedLimit),
      },
    });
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
