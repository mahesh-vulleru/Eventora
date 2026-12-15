import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { cloudinary } from '../../config/integrations';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { Types } from 'mongoose';
import { AuditLog } from '../auth/auditLog.model';
import { Booking } from '../bookings/booking.model';
import { Notification } from '../notifications/notification.model';
import { Organizer } from '../organizers/organizer.model';
import { OrganizerMember } from '../organizers/organizerMember.model';
import { Payment } from '../payments/payment.model';
import { Refund } from '../payments/refund.model';
import { InventoryHold } from '../tickets/inventoryHold.model';
import { Ticket } from '../tickets/ticket.model';
import { TicketType } from '../tickets/ticketType.model';
import { Event } from './event.model';

export const eventRouter = Router();

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const listEventsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().optional(),
  city: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(50),
});

const createEventSchema = z.object({
  body: z
    .object({
      title: z.string().min(3).max(160),
      slug: z.string().min(3).max(160),
      summary: z.string().min(10).max(500),
      description: z.string().min(10),
      categoryId: z.string().min(1),
      bannerUrl: z.string().url().optional(),
      galleryUrls: z.array(z.string().url()).optional(),
      startDate: z.string().datetime(),
      endDate: z.string().datetime(),
      venue: z.object({
        name: z.string().min(1),
        address: z.string().optional().default(''),
        city: z.string().optional().default(''),
        country: z.string().optional().default(''),
        isOnline: z.boolean().default(false),
        streamUrl: z.string().url().optional(),
        coordinates: z
          .object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
          })
          .optional(),
      }),
      status: z.enum(['draft', 'published']).optional().default('draft'),
    })
    .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
      message: 'endDate must be after startDate',
    }),
});

eventRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const parsedQuery = listEventsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new ApiError(
        400,
        'Invalid event list query parameters',
        parsedQuery.error.flatten().fieldErrors
      );
    }

    const { search, category, city, venue, page, limit } = parsedQuery.data;
    const andConditions: Record<string, unknown>[] = [{ status: 'published' }];

    if (typeof category === 'string' && category) {
      andConditions.push({ categoryId: category });
    }
    if (city) {
      andConditions.push({ 'venue.city': new RegExp(escapeRegex(city), 'i') });
    }
    if (venue) {
      const venueRegex = new RegExp(escapeRegex(venue), 'i');
      andConditions.push({
        $or: [
          { 'venue.name': venueRegex },
          { 'venue.city': venueRegex },
          { 'venue.address': venueRegex },
        ],
      });
    }
    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), 'i');
      andConditions.push({
        $or: [{ title: searchRegex }, { summary: searchRegex }, { tags: searchRegex }],
      });
    }

    const filter = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    const [events, total] = await Promise.all([
      Event.find(filter)
        .select('title slug summary bannerUrl startDate endDate venue isFeatured categoryId')
        .populate('categoryId', 'name slug')
        .sort({ isFeatured: -1, startDate: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Event.countDocuments(filter),
    ]);

    sendResponse(res, 200, 'Events retrieved successfully', events, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

const uploadImageSchema = z.object({
  body: z.object({
    imageData: z
      .string()
      .regex(
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/,
        'Image must be a valid JPEG, PNG, or WebP base64 payload'
      ),
    kind: z.enum(['banner', 'gallery']).default('banner'),
  }),
});

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

eventRouter.post(
  '/upload-image',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(uploadImageSchema),
  asyncHandler(async (req, res) => {
    const { imageData, kind } = req.body as { imageData: string; kind: 'banner' | 'gallery' };
    const base64Body = imageData.split(',')[1] ?? '';
    const byteLength = Buffer.byteLength(base64Body, 'base64');
    if (byteLength > MAX_IMAGE_BYTES) {
      throw new ApiError(400, 'Image exceeds maximum allowed size of 5 MB');
    }

    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new ApiError(503, 'Image storage provider (Cloudinary) is not configured');
    }

    const result = await cloudinary.uploader.upload(imageData, {
      folder: `eventora/events/${kind}`,
      resource_type: 'image',
      transformation: [
        {
          width: kind === 'banner' ? 1600 : 1200,
          crop: 'limit',
          quality: 'auto',
          fetch_format: 'auto',
        },
      ],
    });

    sendResponse(res, 201, 'Event image uploaded successfully', {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      kind,
    });
  })
);

const draftEventSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(2).max(160),
      slug: z.string().trim().min(2).max(160).optional(),
      summary: z.string().trim().max(500).optional(),
      description: z.string().trim().optional(),
      categoryId: z.string().optional(),
      bannerUrl: z.string().url().optional(),
      galleryUrls: z.array(z.string().url()).optional(),
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      venue: z
        .object({
          name: z.string().optional().default(''),
          address: z.string().optional().default(''),
          city: z.string().optional().default(''),
          country: z.string().optional().default(''),
          isOnline: z.boolean().default(false),
          streamUrl: z.string().url().optional(),
        })
        .optional(),
    })
    .refine(
      (data) => {
        if (!data.startDate || !data.endDate) return true;
        return new Date(data.endDate) > new Date(data.startDate);
      },
      { message: 'endDate must be after startDate', path: ['endDate'] }
    ),
});

const toDraftSlug = (title: string, providedSlug?: string): string => {
  const base = (providedSlug || title)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `draft-${Date.now()}`;
};

eventRouter.post(
  '/drafts',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(draftEventSchema),
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(403, 'Organizer profile required to save drafts');
    }

    let slug = toDraftSlug(req.body.title, req.body.slug);
    const slugConflict = await Event.exists({ slug });
    if (slugConflict) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const draft = await Event.create({
      ...req.body,
      slug,
      organizerId: organizer._id,
      status: 'draft',
    });
    sendResponse(res, 201, 'Event draft saved successfully', draft);
  })
);

eventRouter.patch(
  '/drafts/:id',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(draftEventSchema),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid draft ID');
    }
    let filter: Record<string, unknown> = { _id: req.params.id, status: 'draft' };
    if (req.user?.role !== 'admin') {
      const userId = new Types.ObjectId(req.user!.userId);
      const member = await OrganizerMember.findOne({ userId, status: 'active' })
        .select('organizerId')
        .lean();
      const organizer = member
        ? { _id: member.organizerId }
        : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
      if (!organizer) {
        throw new ApiError(403, 'Organizer profile required');
      }
      filter = { _id: req.params.id, organizerId: organizer._id, status: 'draft' };
    }

    const updated = await Event.findOneAndUpdate(
      filter,
      { $set: { ...req.body, status: 'draft' } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) {
      throw new ApiError(404, 'Draft event not found or unauthorized');
    }
    sendResponse(res, 200, 'Event draft updated successfully', updated);
  })
);

eventRouter.post(
  '/',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(createEventSchema),
  asyncHandler(async (req, res) => {
    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(403, 'Organizer profile required to create events');
    }

    const existingSlug = await Event.findOne({ slug: req.body.slug.toLowerCase() })
      .select('_id')
      .lean();
    if (existingSlug) {
      throw new ApiError(409, 'An event with this slug already exists');
    }

    const event = await Event.create({
      ...req.body,
      organizerId: organizer._id,
    });
    sendResponse(res, 201, 'Event created successfully', event);
  })
);

const updateEventSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(3).max(160).optional(),
      summary: z.string().trim().min(10).max(500).optional(),
      description: z.string().trim().min(10).optional(),
      termsAndConditions: z.string().trim().max(5000).optional(),
      categoryId: z.string().min(1).optional(),
      bannerUrl: z.string().url().optional(),
      galleryUrls: z.array(z.string().url()).optional(),
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      venue: z
        .object({
          name: z.string().min(1),
          address: z.string().optional().default(''),
          city: z.string().optional().default(''),
          country: z.string().optional().default(''),
          isOnline: z.boolean().default(false),
          streamUrl: z.string().url().optional(),
          coordinates: z
            .object({
              lat: z.number().min(-90).max(90),
              lng: z.number().min(-180).max(180),
            })
            .optional(),
        })
        .optional(),
      tags: z.array(z.string().trim().min(1)).max(20).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one permitted event field is required to update',
    })
    .refine(
      (data) => {
        if (!data.startDate || !data.endDate) return true;
        return new Date(data.endDate) > new Date(data.startDate);
      },
      { message: 'endDate must be after startDate', path: ['endDate'] }
    ),
});

eventRouter.put(
  '/:id',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(updateEventSchema),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    let filter: Record<string, unknown> = { _id: req.params.id };
    if (req.user?.role !== 'admin') {
      const userId = new Types.ObjectId(req.user!.userId);
      const member = await OrganizerMember.findOne({ userId, status: 'active' })
        .select('organizerId')
        .lean();
      const organizer = member
        ? { _id: member.organizerId }
        : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
      if (!organizer) {
        throw new ApiError(403, 'Organizer profile required to edit events');
      }
      filter = { _id: req.params.id, organizerId: organizer._id };
    }

    const existing = await Event.findOne(filter).lean();
    if (!existing) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }
    if (existing.status === 'cancelled' || existing.status === 'completed') {
      throw new ApiError(409, `Cannot edit an event that is ${existing.status}`);
    }

    const nextStart = req.body.startDate ? new Date(req.body.startDate) : existing.startDate;
    const nextEnd = req.body.endDate ? new Date(req.body.endDate) : existing.endDate;
    if (nextStart && nextEnd && nextEnd <= nextStart) {
      throw new ApiError(400, 'endDate must be after startDate');
    }

    const updated = await Event.findOneAndUpdate(
      filter,
      { $set: req.body },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    await AuditLog.create({
      actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
      action: 'event.updated',
      entityType: 'Event',
      entityId: updated._id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        updatedFields: Object.keys(req.body),
        status: updated.status,
      },
    });

    sendResponse(res, 200, 'Event updated successfully', updated);
  })
);

eventRouter.post(
  '/:id/publish',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    let filter: Record<string, unknown> = { _id: req.params.id };
    let isVerifiedOrganizer = req.user?.role === 'admin';

    if (req.user?.role !== 'admin') {
      const userId = new Types.ObjectId(req.user!.userId);
      const member = await OrganizerMember.findOne({ userId, status: 'active' })
        .select('organizerId')
        .lean();
      const organizer = member
        ? await Organizer.findById(member.organizerId).select('_id verificationStatus').lean()
        : await Organizer.findOne({ ownerId: userId }).select('_id verificationStatus').lean();
      if (!organizer) {
        throw new ApiError(403, 'Organizer profile required to publish events');
      }
      isVerifiedOrganizer = organizer.verificationStatus === 'verified';
      filter = { _id: req.params.id, organizerId: organizer._id };
    }

    const event = await Event.findOne(filter);
    if (!event) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }
    if (event.status === 'published') {
      return sendResponse(res, 200, 'Event is already published', event);
    }
    if (event.status === 'cancelled' || event.status === 'completed') {
      throw new ApiError(409, `Cannot publish an event that is ${event.status}`);
    }

    const missingFields: string[] = [];
    if (!event.title || event.title.trim().length < 3) missingFields.push('title');
    if (!event.summary || event.summary.trim().length < 10) missingFields.push('summary');
    if (!event.description || event.description.trim().length < 10) missingFields.push('description');
    if (!event.categoryId) missingFields.push('category');
    if (!event.startDate || !event.endDate || event.endDate <= event.startDate) {
      missingFields.push('valid start and end date');
    }
    if (!event.venue?.name?.trim()) missingFields.push('venue name');

    const activeTicketCount = await TicketType.countDocuments({
      eventId: event._id,
      isActive: true,
    });
    if (activeTicketCount === 0) {
      missingFields.push('at least one active ticket category');
    }

    if (missingFields.length > 0) {
      throw new ApiError(
        400,
        `Complete the following before publishing: ${missingFields.join(', ')}`
      );
    }

    const canPublishImmediately = isVerifiedOrganizer || event.approvalStatus === 'approved';
    event.approvalStatus = canPublishImmediately ? 'approved' : 'pending';
    if (canPublishImmediately) {
      event.status = 'published';
    }
    await event.save();

    await AuditLog.create({
      actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
      action: canPublishImmediately ? 'event.published' : 'event.submitted_for_approval',
      entityType: 'Event',
      entityId: event._id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        status: event.status,
        approvalStatus: event.approvalStatus,
      },
    });

    sendResponse(
      res,
      200,
      canPublishImmediately
        ? 'Event published successfully'
        : 'Event submitted for admin approval',
      event
    );
  })
);

const cancelEventSchema = z.object({
  body: z
    .object({
      reason: z.string().trim().min(5).max(500).optional(),
    })
    .optional(),
});

const cancelEventHandler = asyncHandler(async (req, res) => {
  if (!Types.ObjectId.isValid(req.params.id)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  let filter: Record<string, unknown> = { _id: req.params.id };
  if (req.user?.role !== 'admin') {
    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(403, 'Organizer profile required to cancel events');
    }
    filter = { _id: req.params.id, organizerId: organizer._id };
  }

  const event = await Event.findOne(filter);
  if (!event) {
    throw new ApiError(404, 'Event not found or unauthorized');
  }
  if (event.status === 'cancelled') {
    throw new ApiError(409, 'Event is already cancelled');
  }
  if (event.status === 'completed') {
    throw new ApiError(409, 'Completed events cannot be cancelled');
  }

  const cancellationReason =
    (req.body as { reason?: string } | undefined)?.reason ||
    'Cancelled by event organizer';

  event.status = 'cancelled';
  await event.save();

  const activeBookings = await Booking.find({
    eventId: event._id,
    status: { $in: ['pending', 'confirmed'] },
  });

  const bookingIds = activeBookings.map((b) => b._id);
  const ticketQtyByType = new Map<string, number>();
  const affectedUserIds = new Set<string>();

  for (const booking of activeBookings) {
    booking.status = 'cancelled';
    affectedUserIds.add(booking.userId.toString());
    for (const item of booking.items) {
      const key = item.ticketTypeId.toString();
      ticketQtyByType.set(key, (ticketQtyByType.get(key) ?? 0) + item.quantity);
    }
  }

  if (activeBookings.length > 0) {
    await Promise.all([
      ...activeBookings.map((b) => b.save()),
      Ticket.updateMany(
        { bookingId: { $in: bookingIds }, status: 'valid' },
        { $set: { status: 'cancelled' } }
      ),
      ...Array.from(ticketQtyByType.entries()).map(([ticketTypeId, qty]) =>
        TicketType.findByIdAndUpdate(ticketTypeId, { $inc: { quantitySold: -qty } })
      ),
    ]);
  }

  let refundsInitiated = 0;
  if (bookingIds.length > 0) {
    const capturedPayments = await Payment.find({
      bookingId: { $in: bookingIds },
      status: { $in: ['captured', 'authorized'] },
    }).lean();

    if (capturedPayments.length > 0) {
      const existingRefunds = await Refund.find({
        paymentId: { $in: capturedPayments.map((p) => p._id) },
      })
        .select('paymentId')
        .lean();
      const refundedPaymentIds = new Set(existingRefunds.map((r) => r.paymentId.toString()));

      const newRefunds = capturedPayments
        .filter((p) => !refundedPaymentIds.has(p._id.toString()))
        .map((p) => ({
          paymentId: p._id,
          bookingId: p.bookingId,
          userId: p.userId,
          amount: p.amount,
          reason: cancellationReason,
          status: 'requested' as const,
        }));

      if (newRefunds.length > 0) {
        await Refund.insertMany(newRefunds);
        refundsInitiated = newRefunds.length;
      }
    }
  }

  let notificationsSent = 0;
  if (affectedUserIds.size > 0) {
    const notifications = Array.from(affectedUserIds).map((userId) => ({
      userId: new Types.ObjectId(userId),
      title: `Event Cancelled: ${event.title}`,
      message: `${event.title} has been cancelled (${cancellationReason}). Any eligible refund has been queued.`,
      type: 'event' as const,
      actionUrl: '/app/bookings',
    }));
    await Notification.insertMany(notifications);
    notificationsSent = notifications.length;
  }

  await AuditLog.create({
    actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
    action: 'event.cancelled',
    entityType: 'Event',
    entityId: event._id,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
    metadata: {
      reason: cancellationReason,
      affectedBookings: activeBookings.length,
      refundsInitiated,
      notificationsSent,
    },
  });

  sendResponse(res, 200, 'Event cancelled successfully', {
    event,
    affectedBookings: activeBookings.length,
    refundsInitiated,
    notificationsSent,
  });
});

eventRouter.post(
  '/:id/cancel',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(cancelEventSchema),
  cancelEventHandler
);

const deleteDraftEventSchema = z.object({
  params: z.object({
    id: z.string().min(1),
  }),
});

const deleteDraftHandler = asyncHandler(async (req, res) => {
  if (!Types.ObjectId.isValid(req.params.id)) {
    throw new ApiError(400, 'Invalid event ID');
  }

  let filter: Record<string, unknown> = { _id: req.params.id, status: 'draft' };
  if (req.user?.role !== 'admin') {
    const userId = new Types.ObjectId(req.user!.userId);
    const member = await OrganizerMember.findOne({ userId, status: 'active' })
      .select('organizerId')
      .lean();
    const organizer = member
      ? { _id: member.organizerId }
      : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
    if (!organizer) {
      throw new ApiError(403, 'Organizer profile required to delete drafts');
    }
    filter = { _id: req.params.id, organizerId: organizer._id, status: 'draft' };
  }

  const event = await Event.findOne(filter);
  if (!event) {
    throw new ApiError(404, 'Draft event not found or unauthorized');
  }

  const activeBookings = await Booking.find({
    eventId: event._id,
    status: { $in: ['pending', 'confirmed'] },
  }).lean();

  if (activeBookings.length > 0) {
    throw new ApiError(409, 'Cannot delete draft event with existing bookings');
  }

  await Promise.all([
    Event.deleteOne({ _id: event._id }),
    TicketType.deleteMany({ eventId: event._id }),
  ]);

  await AuditLog.create({
    actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
    action: 'event.draft_deleted',
    entityType: 'Event',
    entityId: event._id,
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
    metadata: {
      title: event.title,
      slug: event.slug,
    },
  });

  sendResponse(res, 200, 'Draft event deleted successfully', { deletedId: event._id.toString() });
});

eventRouter.delete(
  '/:id',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(deleteDraftEventSchema),
  deleteDraftHandler
);

eventRouter.post(
  '/:id/duplicate',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid event ID');
    }

    let filter: Record<string, unknown> = { _id: req.params.id };
    if (req.user?.role !== 'admin') {
      const userId = new Types.ObjectId(req.user!.userId);
      const member = await OrganizerMember.findOne({ userId, status: 'active' })
        .select('organizerId')
        .lean();
      const organizer = member
        ? { _id: member.organizerId }
        : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
      if (!organizer) {
        throw new ApiError(403, 'Organizer profile required to duplicate events');
      }
      filter = { _id: req.params.id, organizerId: organizer._id };
    }

    const source = await Event.findOne(filter).lean();
    if (!source) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    const baseSlug = `${source.slug}-copy`;
    let candidateSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    if (await Event.exists({ slug: candidateSlug })) {
      candidateSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 8)}`;
    }

    const duplicated = await Event.create({
      organizerId: source.organizerId,
      categoryId: source.categoryId,
      title: `${source.title} (Copy)`,
      slug: candidateSlug,
      summary: source.summary,
      description: source.description,
      termsAndConditions: source.termsAndConditions,
      bannerUrl: source.bannerUrl,
      galleryUrls: source.galleryUrls ?? [],
      venue: source.venue,
      startDate: source.startDate,
      endDate: source.endDate,
      schedule: source.schedule ?? [],
      seatingConfig: source.seatingConfig,
      tags: source.tags ?? [],
      status: 'draft',
      approvalStatus: 'pending',
      isFeatured: false,
    });

    const sourceTickets = await TicketType.find({ eventId: source._id }).lean();
    let copiedTicketCategories = 0;
    if (sourceTickets.length > 0) {
      await TicketType.insertMany(
        sourceTickets.map((t) => ({
          eventId: duplicated._id,
          name: t.name,
          description: t.description,
          price: t.price,
          currency: t.currency,
          quantityTotal: t.quantityTotal,
          quantitySold: 0,
          maxPerOrder: t.maxPerOrder,
          salesStartAt: t.salesStartAt,
          salesEndAt: t.salesEndAt,
          isActive: t.isActive,
        }))
      );
      copiedTicketCategories = sourceTickets.length;
    }

    await AuditLog.create({
      actorId: req.user?.userId ? new Types.ObjectId(req.user.userId) : undefined,
      action: 'event.duplicated',
      entityType: 'Event',
      entityId: duplicated._id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: {
        sourceEventId: source._id.toString(),
        copiedTicketCategories,
      },
    });

    sendResponse(res, 201, 'Event duplicated as draft successfully', {
      event: duplicated,
      copiedTicketCategories,
    });
  })
);

interface PopulatedOrganizer {
  _id: { toString(): string };
  organizationName: string;
  description?: string;
  logoUrl?: string;
  website?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}

const seatingSectionSchema = z.object({
  name: z.string().trim().min(1).max(60),
  rows: z.coerce.number().int().min(1).max(50),
  seatsPerRow: z.coerce.number().int().min(1).max(50),
  ticketTypeId: z.string().optional(),
  blockedSeats: z.array(z.string().trim().min(1)).default([]),
});

const updateSeatingSchema = z.object({
  body: z.object({
    hasAssignedSeating: z.boolean(),
    sections: z.array(seatingSectionSchema).max(20).default([]),
  }),
});

eventRouter.get(
  '/:id/seating',
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid event ID');
    }
    const event = await Event.findById(req.params.id).select('seatingConfig').lean();
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    const config = event.seatingConfig ?? { hasAssignedSeating: false, sections: [] };
    const totalSeats = config.sections.reduce(
      (sum, section) => sum + section.rows * section.seatsPerRow,
      0
    );
    const blockedCount = config.sections.reduce(
      (sum, section) => sum + (section.blockedSeats?.length ?? 0),
      0
    );
    sendResponse(res, 200, 'Seating configuration retrieved successfully', {
      ...config,
      totalSeats,
      availableSeats: Math.max(0, totalSeats - blockedCount),
    });
  })
);

eventRouter.put(
  '/:id/seating',
  authenticate,
  authorizeRoles('organizer', 'admin'),
  validateRequest(updateSeatingSchema),
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid event ID');
    }
    let filter: Record<string, unknown> = { _id: req.params.id };
    if (req.user?.role !== 'admin') {
      const userId = new Types.ObjectId(req.user!.userId);
      const member = await OrganizerMember.findOne({ userId, status: 'active' })
        .select('organizerId')
        .lean();
      const organizer = member
        ? { _id: member.organizerId }
        : await Organizer.findOne({ ownerId: userId }).select('_id').lean();
      if (!organizer) {
        throw new ApiError(403, 'Organizer profile required');
      }
      filter = { _id: req.params.id, organizerId: organizer._id };
    }

    const updated = await Event.findOneAndUpdate(
      filter,
      { $set: { seatingConfig: req.body } },
      { new: true, runValidators: true }
    )
      .select('seatingConfig')
      .lean();
    if (!updated) {
      throw new ApiError(404, 'Event not found or unauthorized');
    }

    const config = updated.seatingConfig ?? { hasAssignedSeating: false, sections: [] };
    const totalSeats = config.sections.reduce(
      (sum, section) => sum + section.rows * section.seatsPerRow,
      0
    );
    const blockedCount = config.sections.reduce(
      (sum, section) => sum + (section.blockedSeats?.length ?? 0),
      0
    );
    sendResponse(res, 200, 'Seating configuration saved successfully', {
      ...config,
      totalSeats,
      availableSeats: Math.max(0, totalSeats - blockedCount),
    });
  })
);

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
      .select('name description price currency quantityTotal quantitySold salesStartAt salesEndAt')
      .sort({ price: 1, name: 1 })
      .lean();
    const now = new Date();
    const ticketTypeIds = ticketCategories.map((ticketCategory) => ticketCategory._id);
    const activeHolds =
      ticketTypeIds.length > 0
        ? await InventoryHold.aggregate<{ _id: { toString(): string }; held: number }>([
            {
              $match: {
                ticketTypeId: { $in: ticketTypeIds },
                status: 'active',
                expiresAt: { $gt: now },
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
      activeHolds.map((hold): [string, number] => [hold._id.toString(), hold.held])
    );
    const organizer = event.organizerId as unknown as PopulatedOrganizer | null;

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
            coordinates: event.venue.coordinates ?? null,
          }
        : null,
      organizer: organizer
        ? {
            organizationName: organizer.organizationName,
            description: organizer.description ?? '',
            logoUrl: organizer.logoUrl ?? null,
            website: organizer.website ?? null,
            verificationStatus: organizer.verificationStatus,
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
            : ticketCategory.salesStartAt && ticketCategory.salesStartAt.getTime() > now.getTime()
              ? 'upcoming'
              : ticketCategory.salesEndAt && ticketCategory.salesEndAt.getTime() <= now.getTime()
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
