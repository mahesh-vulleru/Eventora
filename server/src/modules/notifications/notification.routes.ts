import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Notification } from './notification.model';

export const notificationRouter = Router();

notificationRouter.get(
  '/my',
  authenticate,
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ userId: req.user?.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendResponse(res, 200, 'Notifications retrieved', notifications);
  })
);

notificationRouter.patch(
  '/:id/read',
  authenticate,
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user?.userId },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!notification) {
      throw new ApiError(404, 'Notification not found');
    }
    sendResponse(res, 200, 'Notification marked as read', notification);
  })
);
