import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { TicketType } from '../tickets/ticketType.model';
import { Event } from './event.model';

export const eventRouter = Router();

eventRouter.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
      .select('title description')
      .lean();

    if (!event) {
      throw new ApiError(404, 'Event not found');
    }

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

    sendResponse(res, 200, 'Event details retrieved successfully', {
      title: event.title,
      description: event.description,
      ticketCategories: ticketCategories.map((ticketCategory) => {
        const availableQuantity = Math.max(
          0,
          ticketCategory.quantityTotal - (ticketCategory.quantitySold ?? 0)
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
