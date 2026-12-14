import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { TicketType } from '../tickets/ticketType.model';
import { Event } from './event.model';

export const eventRouter = Router();

interface PopulatedOrganizer {
  _id: { toString(): string };
  organizationName: string;
  description?: string;
  logoUrl?: string;
  website?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}

eventRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
      .select({
        title: 1,
        description: 1,
        termsAndConditions: 1,
        bannerUrl: 1,
        galleryUrls: 1,
        organizerId: 1,
        startDate: 1,
        endDate: 1,
        venue: 1,
        schedule: 1,
      })
      .populate('organizerId', 'organizationName description logoUrl website verificationStatus')
      .lean();

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

    const ticketCategories = await TicketType.find({
      eventId: event._id,
      isActive: true,
    })
      .select('name description price currency')
      .sort({ price: 1, name: 1 })
      .lean();

    const organizerDoc = event.organizerId as unknown as PopulatedOrganizer | null;

    sendResponse(res, 200, 'Event details retrieved successfully', {
      title: event.title,
      description: event.description,
      termsAndConditions: event.termsAndConditions ?? null,
      bannerUrl: event.bannerUrl ?? null,
      galleryUrls: event.galleryUrls ?? [],
      startDate: event.startDate,
      endDate: event.endDate,
      schedule: (event.schedule ?? [])
        .slice()
        .sort((left, right) => left.startTime.getTime() - right.startTime.getTime())
        .map((item) => ({
          title: item.title,
          startTime: item.startTime,
          endTime: item.endTime,
          description: item.description,
        })),
      venue: event.venue
        ? {
            name: event.venue.name,
            address: event.venue.address ?? '',
            city: event.venue.city ?? '',
            country: event.venue.country ?? '',
            isOnline: Boolean(event.venue.isOnline),
          }
        : null,
      organizer: organizerDoc
        ? {
            organizationName: organizerDoc.organizationName,
            description: organizerDoc.description ?? '',
            logoUrl: organizerDoc.logoUrl ?? null,
            website: organizerDoc.website ?? null,
            verificationStatus: organizerDoc.verificationStatus,
          }
        : null,
      ticketCategories: ticketCategories.map((ticketCategory) => ({
        id: ticketCategory._id.toString(),
        name: ticketCategory.name,
        description: ticketCategory.description,
        price: ticketCategory.price,
        currency: ticketCategory.currency,
      })),
    });
  })
);
