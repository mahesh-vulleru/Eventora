import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Event } from '../events/event.model';
import { RecentlyViewedEvent } from './recentlyViewedEvent.model';
import { User } from './user.model';

export const userRouter = Router();

interface ViewedEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: Date;
  venue?: {
    name: string;
    city: string;
    country: string;
    isOnline: boolean;
  };
}

interface AggregatedRecentlyViewedEvent {
  viewedAt: Date;
  event: ViewedEvent;
}

const getCustomerId = (userId?: string): Types.ObjectId => {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  return new Types.ObjectId(userId);
};

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().max(20).optional(),
    avatarUrl: z.string().url().optional(),
  }),
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  }),
});

userRouter.get(
  '/me/recently-viewed',
  authenticate,
  authorizeRoles('customer'),
  asyncHandler(async (req, res) => {
    const recentlyViewedEvents =
      await RecentlyViewedEvent.aggregate<AggregatedRecentlyViewedEvent>([
        { $match: { userId: getCustomerId(req.user?.userId) } },
        { $sort: { viewedAt: -1 } },
        {
          $lookup: {
            from: Event.collection.name,
            localField: 'eventId',
            foreignField: '_id',
            as: 'event',
          },
        },
        { $unwind: '$event' },
        { $match: { 'event.status': 'published' } },
        { $limit: 8 },
        {
          $project: {
            viewedAt: 1,
            event: {
              _id: '$event._id',
              title: '$event.title',
              slug: '$event.slug',
              summary: '$event.summary',
              bannerUrl: '$event.bannerUrl',
              startDate: '$event.startDate',
              venue: '$event.venue',
            },
          },
        },
      ]);

    const events = recentlyViewedEvents.map(({ event, viewedAt }) => ({
      id: event._id.toString(),
      title: event.title,
      slug: event.slug,
      summary: event.summary,
      bannerUrl: event.bannerUrl ?? null,
      startDate: event.startDate,
      venue: event.venue ?? null,
      viewedAt,
    }));

    sendResponse(res, 200, 'Recently viewed events retrieved successfully', {
      events,
      count: events.length,
    });
  })
);

userRouter.post(
  '/me/recently-viewed/:slug',
  authenticate,
  authorizeRoles('customer'),
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
      .select('_id')
      .lean();
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const filter = {
      userId: getCustomerId(req.user?.userId),
      eventId: event._id,
    };
    const viewedAt = new Date();
    try {
      await RecentlyViewedEvent.findOneAndUpdate(
        filter,
        { $set: { viewedAt } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }
      await RecentlyViewedEvent.updateOne(filter, { $set: { viewedAt } });
    }

    sendResponse(res, 200, 'Event view recorded successfully', { recorded: true });
  })
);

userRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user?.userId).select('-passwordHash').lean();
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    sendResponse(res, 200, 'User profile retrieved', user);
  })
);

userRouter.patch(
  '/me',
  authenticate,
  validateRequest(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const updated = await User.findByIdAndUpdate(
      req.user?.userId,
      { $set: req.body },
      { new: true, runValidators: true }
    )
      .select('-passwordHash')
      .lean();
    if (!updated) {
      throw new ApiError(404, 'User not found');
    }
    sendResponse(res, 200, 'Profile updated successfully', updated);
  })
);

userRouter.post(
  '/change-password',
  authenticate,
  validateRequest(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user?.userId).select('+passwordHash');
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(400, 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    sendResponse(res, 200, 'Password updated successfully');
  })
);
