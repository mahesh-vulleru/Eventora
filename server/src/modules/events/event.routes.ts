import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Organizer } from '../organizers/organizer.model';
import { Event } from './event.model';

export const eventRouter = Router();

eventRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
      .select(
        'title description bannerUrl galleryUrls organizerId startDate endDate venue.name venue.address venue.city venue.country venue.isOnline'
      )
      .lean();

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const organizer = await Organizer.findById(event.organizerId)
      .select('organizationName description logoUrl website verificationStatus')
      .lean();

    sendResponse(res, 200, 'Event details retrieved successfully', {
      title: event.title,
      description: event.description,
      bannerUrl: event.bannerUrl,
      galleryUrls: event.galleryUrls ?? [],
      startDate: event.startDate,
      endDate: event.endDate,
      venue: {
        name: event.venue.name,
        address: event.venue.address,
        city: event.venue.city,
        country: event.venue.country,
        isOnline: event.venue.isOnline,
      },
      organizer: organizer
        ? {
            organizationName: organizer.organizationName,
            description: organizer.description,
            logoUrl: organizer.logoUrl,
            website: organizer.website,
            isVerified: organizer.verificationStatus === 'verified',
          }
        : null,
    });
  })
);
