import { Router } from 'express';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { Booking } from './booking.model';
import { Event, IEvent } from '../events/event.model';
import { Types } from 'mongoose';

interface PopulatedEvent {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  summary: string;
  bannerUrl?: string;
  startDate: Date;
  endDate: Date;
  venue: {
    name: string;
    address: string;
    city: string;
    country: string;
    isOnline: boolean;
    streamUrl?: string;
  };
  schedule: Array<{ title: string; startTime: Date; endTime?: Date; description?: string }>;
  status: string;
}

interface PopulatedBooking {
  _id: Types.ObjectId;
  bookingReference: string;
  status: string;
  eventId: PopulatedEvent | null;
}

export const bookingRouter = Router();

bookingRouter.use(authenticate, authorizeRoles('customer'));

bookingRouter.get(
  '/my',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const bookings = await Booking.find({
      userId,
      status: { $in: ['confirmed', 'pending'] },
    })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
        match: { status: 'published' },
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedBooking[]>();

    const now = new Date();
    const upcomingBookings = bookings
      .filter((booking) => {
        const event = booking.eventId;
        return event && event.status === 'published' && event.endDate >= now;
      })
      .sort((a, b) => a.eventId!.startDate.getTime() - b.eventId!.startDate.getTime());

    const data = upcomingBookings.map((booking) => {
      const event = booking.eventId;
      if (!event) return null;

      return {
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        event: {
          id: event._id.toString(),
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bannerUrl: event.bannerUrl ?? null,
          startDate: event.startDate,
          endDate: event.endDate,
          venue: event.venue
            ? {
                name: event.venue.name,
                address: event.venue.address ?? '',
                city: event.venue.city ?? '',
                country: event.venue.country ?? '',
                isOnline: event.venue.isOnline,
                streamUrl: event.venue.streamUrl ?? null,
              }
            : null,
          schedule: (event.schedule ?? [])
            .slice()
            .sort((left, right) => left.startTime.getTime() - right.startTime.getTime())
            .map((item) => ({
              title: item.title,
              startTime: item.startTime,
              endTime: item.endTime,
              description: item.description,
            })),
        },
      };
    }).filter(Boolean);

    sendResponse(res, 200, 'Upcoming bookings retrieved successfully', {
      bookings: data,
      count: data.length,
    });
  })
);

bookingRouter.get(
  '/my/all',
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);

    const bookings = await Booking.find({ userId })
      .populate({
        path: 'eventId',
        select: 'title slug summary bannerUrl startDate endDate venue schedule status',
      })
      .sort({ createdAt: -1 })
      .lean<PopulatedBooking[]>();

    const now = new Date();
    const data = bookings.map((booking) => {
      const event = booking.eventId;
      if (!event) return null;

      const isUpcoming = event.status === 'published' && event.endDate >= now;
      const isPast = event.endDate < now;
      const isCancelled = booking.status === 'cancelled' || booking.status === 'refunded' || event.status === 'cancelled';

      return {
        bookingId: booking._id.toString(),
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        event: {
          id: event._id.toString(),
          title: event.title,
          slug: event.slug,
          summary: event.summary,
          bannerUrl: event.bannerUrl ?? null,
          startDate: event.startDate,
          endDate: event.endDate,
          venue: event.venue
            ? {
                name: event.venue.name,
                address: event.venue.address ?? '',
                city: event.venue.city ?? '',
                country: event.venue.country ?? '',
                isOnline: event.venue.isOnline,
                streamUrl: event.venue.streamUrl ?? null,
              }
            : null,
          schedule: (event.schedule ?? [])
            .slice()
            .sort((left, right) => left.startTime.getTime() - right.startTime.getTime())
            .map((item) => ({
              title: item.title,
              startTime: item.startTime,
              endTime: item.endTime,
              description: item.description,
            })),
        },
        isUpcoming,
        isPast,
        isCancelled,
      };
    }).filter(Boolean);

    sendResponse(res, 200, 'All bookings retrieved successfully', {
      bookings: data,
      count: data.length,
    });
  })
);