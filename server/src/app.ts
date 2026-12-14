
import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFound';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bookingRouter } from './modules/bookings/booking.routes';
import { categoryRouter } from './modules/categories/category.routes';
import { checkinRouter } from './modules/checkin/checkin.routes';
import { eventRouter } from './modules/events/event.routes';
import { notificationRouter } from './modules/notifications/notification.routes';
import { organizerRouter } from './modules/organizers/organizer.routes';
import { paymentRouter } from './modules/payments/payment.routes';
import { ticketRouter } from './modules/tickets/ticket.routes';
import { userRouter } from './modules/users/user.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { bookingRouter } from './modules/bookings/booking.routes';
import { organizerRouter } from './modules/organizers/organizer.routes';

export const createApp = (): Application => {
  const app = express();

  // Security & HTTP middleware
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health Check
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: 'Eventora API is running',
    });
  });

  // API v1 Routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/categories', categoryRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/organizers', organizerRouter);
  app.use('/api/v1/tickets', ticketRouter);
  app.use('/api/v1/bookings', bookingRouter);
  app.use('/api/v1/payments', paymentRouter);
  app.use('/api/v1/checkin', checkinRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/notifications', notificationRouter);
  // API Routes
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/bookings', bookingRouter);
  app.use('/api/v1/organizer', organizerRouter);

  // 404 & Centralized Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
