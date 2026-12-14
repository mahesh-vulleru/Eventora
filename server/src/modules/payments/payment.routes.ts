import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { razorpayClient } from '../../config/integrations';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { ApiError } from '../../utils/ApiError';
import { sendResponse } from '../../utils/ApiResponse';
import { asyncHandler } from '../../utils/asyncHandler';
import { Booking } from '../bookings/booking.model';
import { Payment } from './payment.model';

export const paymentRouter = Router();

const createOrderSchema = z.object({
  body: z.object({
    bookingId: z.string().min(1),
  }),
});

const verifyPaymentSchema = z.object({
  body: z.object({
    paymentId: z.string().min(1),
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  }),
});

paymentRouter.post(
  '/create',
  authenticate,
  validateRequest(createOrderSchema),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({
      _id: req.body.bookingId,
      userId: req.user?.userId,
    }).lean();

    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }

    if (!razorpayClient) {
      throw new ApiError(503, 'Payment provider (Razorpay) is not configured');
    }

    const order = await razorpayClient.orders.create({
      amount: Math.round(booking.totalAmount * 100),
      currency: booking.currency || 'INR',
      receipt: booking.bookingReference,
    });

    const payment = await Payment.create({
      bookingId: booking._id,
      userId: req.user?.userId,
      provider: 'razorpay',
      providerOrderId: order.id,
      amount: booking.totalAmount,
      currency: booking.currency,
      status: 'created',
    });

    sendResponse(res, 201, 'Payment order created', { payment, order });
  })
);

paymentRouter.post(
  '/verify',
  authenticate,
  validateRequest(verifyPaymentSchema),
  asyncHandler(async (req, res) => {
    const { paymentId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    if (!env.RAZORPAY_KEY_SECRET) {
      throw new ApiError(503, 'Payment verification secret is not configured');
    }

    const expectedSignature = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      throw new ApiError(400, 'Invalid payment signature');
    }

    const payment = await Payment.findOneAndUpdate(
      { _id: paymentId, userId: req.user?.userId },
      { $set: { providerPaymentId: razorpayPaymentId, status: 'captured' } },
      { new: true }
    ).lean();

    if (!payment) {
      throw new ApiError(404, 'Payment record not found');
    }

    sendResponse(res, 200, 'Payment verified successfully', payment);
  })
);

paymentRouter.get(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const payment = await Payment.findOne({
      _id: req.params.id,
      userId: req.user?.userId,
    }).lean();
    if (!payment) {
      throw new ApiError(404, 'Payment not found');
    }
    sendResponse(res, 200, 'Payment retrieved', payment);
  })
);
