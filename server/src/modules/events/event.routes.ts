import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Event } from './event.model';

export const eventRouter = Router();

eventRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
      .select('title description bannerUrl galleryUrls')
      .lean();

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    sendResponse(res, 200, 'Event details retrieved successfully', {
      title: event.title,
      description: event.description,
      bannerUrl: event.bannerUrl,
      galleryUrls: event.galleryUrls ?? [],
    });
  })
);
