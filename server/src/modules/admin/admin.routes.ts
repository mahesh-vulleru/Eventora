import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendResponse } from '../../utils/ApiResponse';
import { User } from '../users/user.model';

export const adminRouter = Router();

adminRouter.get(
  '/stats/registered-users',
  authenticate,
  authorizeRoles('admin'),
  asyncHandler(async (_req, res) => {
    const count = await User.countDocuments({ role: 'customer' });

    sendResponse(res, 200, 'Registered customer count retrieved successfully', { count });
  })
);
