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
      .select('name description price currency')
      .sort({ price: 1, name: 1 })
      .lean();

    sendResponse(res, 200, 'Event details retrieved successfully', {
      title: event.title,
      description: event.description,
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
