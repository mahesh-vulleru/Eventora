import { Router, Request } from 'express';
import { Types } from 'mongoose';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Event } from '../events/event.model';
import { Favorite } from './favorite.model';

interface FavoriteEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: Date;
  venue: {
    name: string;
    city: string;
    country: string;
    isOnline: boolean;
  };
}

interface PopulatedFavorite {
  _id: Types.ObjectId;
  createdAt: Date;
  eventId: FavoriteEvent | null;
}

const getCustomerId = (req: Request): Types.ObjectId => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(401, 'Authentication required.');
  }
  return new Types.ObjectId(userId);
};

const getPublishedEventId = async (slug: string): Promise<Types.ObjectId> => {
  const event = await Event.findOne({ slug, status: 'published' }).select('_id').lean();
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  return event._id;
};

export const favoriteRouter = Router();

favoriteRouter.use(authenticate, authorizeRoles('customer'));

favoriteRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const favorites = await Favorite.find({ userId: getCustomerId(req) })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate venue',
        match: { status: 'published' },
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedFavorite[]>();

    const data = favorites.flatMap((favorite) => {
      const event = favorite.eventId;
      if (!event) return [];

      return [
        {
          id: event._id.toString(),
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bannerUrl: event.bannerUrl ?? null,
          startDate: event.startDate,
          venue: event.venue,
          savedAt: favorite.createdAt,
        },
      ];
    });

    sendResponse(res, 200, 'Favorite events retrieved successfully', {
      favorites: data,
      count: data.length,
    });
  })
);

favoriteRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const eventId = await getPublishedEventId(req.params.slug);
    const favorite = await Favorite.exists({ userId: getCustomerId(req), eventId });

    sendResponse(res, 200, 'Favorite status retrieved successfully', {
      isFavorite: Boolean(favorite),
    });
  })
);

favoriteRouter.post(
  '/:slug',
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const eventId = await getPublishedEventId(req.params.slug);
    const existing = await Favorite.findOne({ userId, eventId });
    if (existing) {
      sendResponse(res, 200, 'Event is already in favorites', { isFavorite: true });
      return;
    }

    try {
      await Favorite.create({ userId, eventId });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        sendResponse(res, 200, 'Event is already in favorites', { isFavorite: true });
        return;
      }
      throw error;
    }

    sendResponse(res, 201, 'Event added to favorites', { isFavorite: true });
  })
);

favoriteRouter.delete(
  '/:slug',
  asyncHandler(async (req, res) => {
    const userId = getCustomerId(req);
    const eventId = await getPublishedEventId(req.params.slug);
    await Favorite.deleteOne({ userId, eventId });

    sendResponse(res, 200, 'Event removed from favorites', { isFavorite: false });
  })
);
