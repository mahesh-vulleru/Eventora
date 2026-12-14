import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { User } from './user.model';

export const userRouter = Router();

const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().max(20).optional(),
    avatarUrl: z.string().url().optional(),
  }),
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  }),
});

userRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user?.userId).select('-passwordHash').lean();
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    sendResponse(res, 200, 'User profile retrieved', user);
  })
);

userRouter.patch(
  '/me',
  authenticate,
  validateRequest(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const updated = await User.findByIdAndUpdate(
      req.user?.userId,
      { $set: req.body },
      { new: true, runValidators: true }
    )
      .select('-passwordHash')
      .lean();
    if (!updated) {
      throw new ApiError(404, 'User not found');
    }
    sendResponse(res, 200, 'Profile updated successfully', updated);
  })
);

userRouter.post(
  '/change-password',
  authenticate,
  validateRequest(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user?.userId).select('+passwordHash');
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(400, 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    sendResponse(res, 200, 'Password updated successfully');
  })
);
