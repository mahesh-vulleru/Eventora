import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Organizer } from '../organizers/organizer.model';
import { InventoryHold } from '../tickets/inventoryHold.model';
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
      .select(
        'title description bannerUrl galleryUrls organizerId startDate endDate venue.name venue.address venue.city venue.country venue.isOnline'
      )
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

    const organizer = await Organizer.findById(event.organizerId)
      .select('organizationName description logoUrl website verificationStatus')
      .lean();
    const ticketCategories = await TicketType.find({
      eventId: event._id,
      isActive: true,
    })
      .select(
        'name description price currency quantityTotal quantitySold salesStartAt salesEndAt'
      )
      .sort({ price: 1, name: 1 })
      .lean();
    const now = Date.now();

    const nowDate = new Date();
    const now = nowDate.getTime();

    const ticketTypeIds = ticketCategories.map((tc) => tc._id);
    const activeHolds =
      ticketTypeIds.length > 0
        ? await InventoryHold.aggregate<{ _id: { toString(): string }; held: number }>([
            {
              $match: {
                ticketTypeId: { $in: ticketTypeIds },
                status: 'active',
                expiresAt: { $gt: nowDate },
              },
            },
            {
              $group: {
                _id: '$ticketTypeId',
                held: { $sum: '$quantity' },
              },
            },
          ])
        : [];

    const heldByTicketType = new Map<string, number>(
      activeHolds.map((h) => [h._id.toString(), h.held])
    );

    const organizerDoc = event.organizerId as unknown as PopulatedOrganizer | null;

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
      ticketCategories: ticketCategories.map((ticketCategory) => {
        const availableQuantity = Math.max(
          0,
          ticketCategory.quantityTotal - (ticketCategory.quantitySold ?? 0)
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
            isVerified: organizerDoc.verificationStatus === 'verified',
            verificationStatus: organizerDoc.verificationStatus,
          }
        : null,
      ticketCategories: ticketCategories.map((ticketCategory) => {
        const heldQuantity = heldByTicketType.get(ticketCategory._id.toString()) ?? 0;
        const availableQuantity = Math.max(
          0,
          ticketCategory.quantityTotal - (ticketCategory.quantitySold ?? 0) - heldQuantity
        );
        const availability =
          availableQuantity === 0
            ? 'sold_out'
            : ticketCategory.salesStartAt && ticketCategory.salesStartAt.getTime() > now
              ? 'upcoming'
              : ticketCategory.salesEndAt && ticketCategory.salesEndAt.getTime() <= now
                ? 'ended'
                : 'available';

        return {
          id: ticketCategory._id.toString(),
          name: ticketCategory.name,
          description: ticketCategory.description,
          price: ticketCategory.price,
          currency: ticketCategory.currency,
          availableQuantity,
          availability,
          salesStartAt: ticketCategory.salesStartAt,
        };
      }),
    });
  })
);
