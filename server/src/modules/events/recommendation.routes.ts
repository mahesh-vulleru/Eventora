import { Router } from 'express';
import { Types } from 'mongoose';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Favorite } from '../users/favorite.model';
import { RecentlyViewedEvent } from '../users/recentlyViewedEvent.model';
import { Event } from './event.model';

export const recommendationRouter = Router();

recommendationRouter.get(
  '/events',
  authenticate,
  authorizeRoles('customer'),
  asyncHandler(async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) {
      throw new ApiError(401, 'Authentication required');
    }

    const customerId = new Types.ObjectId(userId);
    const [favorites, recentlyViewed] = await Promise.all([
      Favorite.find({ userId: customerId }).select('eventId').lean(),
      RecentlyViewedEvent.find({ userId: customerId })
        .select('eventId')
        .sort({ viewedAt: -1 })
        .limit(20)
        .lean(),
    ]);

    const favoriteEventIds = new Set(favorites.map(({ eventId }) => eventId.toString()));
    const recentEventIds = new Set(recentlyViewed.map(({ eventId }) => eventId.toString()));
    const excludedIds = new Set([...favoriteEventIds, ...recentEventIds]);
    const preferenceIds = [...excludedIds].map((id) => new Types.ObjectId(id));

    const preferenceEvents = preferenceIds.length
      ? await Event.find({ _id: { $in: preferenceIds }, status: 'published' })
          .select('_id categoryId')
          .lean()
      : [];
    const categoryScores = new Map<string, number>();
    for (const event of preferenceEvents) {
      if (!event.categoryId) continue;
      const eventId = event._id.toString();
      const weight = (favoriteEventIds.has(eventId) ? 2 : 0) + (recentEventIds.has(eventId) ? 1 : 0);
      const categoryId = event.categoryId.toString();
      categoryScores.set(categoryId, (categoryScores.get(categoryId) ?? 0) + weight);
    }

    const excludedEventIds = [...excludedIds].map((id) => new Types.ObjectId(id));
    const upcomingEventsFilter = {
      status: 'published',
      startDate: { $gte: new Date() },
      _id: { $nin: excludedEventIds },
    };
    const eventFields =
      'title slug summary bannerUrl startDate venue isFeatured categoryId';
    const preferredCategoryIds = [...categoryScores.keys()].map((id) => new Types.ObjectId(id));
    const findCandidates = (categoryFilter?: {
      $in?: Types.ObjectId[];
      $nin?: Types.ObjectId[];
    }) =>
      Event.find({
        ...upcomingEventsFilter,
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
      })
        .select(eventFields)
        .sort({ isFeatured: -1, startDate: 1 })
        .limit(40)
        .lean();
    const candidates =
      preferredCategoryIds.length > 0
        ? (
            await Promise.all([
              findCandidates({ $in: preferredCategoryIds }),
              findCandidates({ $nin: preferredCategoryIds }),
            ])
          ).flat()
        : await findCandidates();

    const categoryScore = (categoryId?: Types.ObjectId | null): number =>
      categoryId ? (categoryScores.get(categoryId.toString()) ?? 0) : 0;
    const recommendations = candidates
      .sort(
        (left, right) =>
          categoryScore(right.categoryId) - categoryScore(left.categoryId) ||
          Number(right.isFeatured) - Number(left.isFeatured) ||
          left.startDate.getTime() - right.startDate.getTime()
      )
      .slice(0, 8)
      .map((event) => ({
        id: event._id.toString(),
        title: event.title,
        slug: event.slug,
        summary: event.summary,
        bannerUrl: event.bannerUrl ?? null,
        startDate: event.startDate,
        venue: event.venue
          ? {
              name: event.venue.name,
              city: event.venue.city,
              country: event.venue.country,
              isOnline: event.venue.isOnline,
            }
          : null,
        recommendationReason:
          categoryScore(event.categoryId) > 0
            ? 'Based on events you saved or viewed'
            : event.isFeatured
              ? 'Featured event'
              : 'Upcoming event',
      }));

    sendResponse(res, 200, 'Recommended events retrieved successfully', {
      events: recommendations,
      count: recommendations.length,
    });
  })
);
