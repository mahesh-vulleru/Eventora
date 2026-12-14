import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate, type AuthPayload } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { User } from '../users/user.model';

const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(72),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(72),
  }),
});

const createToken = (user: {
  _id: { toString(): string };
  email: string;
  role: AuthPayload['role'];
}): string =>
  jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    } satisfies AuthPayload,
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] }
  );

const serializeUser = (user: {
  _id: { toString(): string };
  name: string;
  email: string;
  role: AuthPayload['role'];
  avatarUrl?: string;
}) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  avatarUrl: user.avatarUrl,
});

export const authRouter = Router();

authRouter.post(
  '/register',
  validateRequest(registerSchema),
  asyncHandler(async (req, res) => {
    const name: string = req.body.name.trim();
    const email: string = req.body.email.trim().toLowerCase();
    const password: string = req.body.password;

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new ApiError(400, 'Password must be no more than 72 bytes.');
    }

    if (await User.exists({ email })) {
      throw new ApiError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    let user;
    try {
      user = await User.create({
        name,
        email,
        passwordHash,
        role: 'customer',
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ApiError(409, 'An account with this email already exists.');
      }
      throw error;
    }

    sendResponse(res, 201, 'Account created successfully', {
      token: createToken(user),
      user: serializeUser(user),
    });
  })
);

authRouter.post(
  '/login',
  validateRequest(loginSchema),
  asyncHandler(async (req, res) => {
    const email: string = req.body.email.trim().toLowerCase();
    const password: string = req.body.password;
    const user = await User.findOne({ email }).select('+passwordHash');

    if (
      !user ||
      !user.isActive ||
      Buffer.byteLength(password, 'utf8') > 72 ||
      !(await bcrypt.compare(password, user.passwordHash))
    ) {
      throw new ApiError(401, 'Invalid email or password.');
    }

    user.lastLoginAt = new Date();
    await user.save();

    sendResponse(res, 200, 'Signed in successfully', {
      token: createToken(user),
      user: serializeUser(user),
    });
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) {
      throw new ApiError(401, 'Authentication required.');
    }

    const user = await User.findById(userId);
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account is unavailable.');
    }

    sendResponse(res, 200, 'Current user retrieved successfully', {
      user: serializeUser(user),
    });
  })
);