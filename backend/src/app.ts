import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { getUploadsRootDir } from './controllers/uploadController.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { AppError } from './utils/AppError.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { cartRouter } from './routes/cartRoutes.js';
import { catalogRouter } from './routes/catalogRoutes.js';
import { healthRouter } from './routes/healthRoutes.js';
import { notificationRouter } from './routes/notificationRoutes.js';
import { orderRouter } from './routes/orderRoutes.js';
import { reviewRouter } from './routes/reviewRoutes.js';
import { sellerRouter } from './routes/sellerRoutes.js';
import { wishlistRouter } from './routes/wishlistRoutes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new AppError(403, 'Origin not allowed by CORS policy', 'CORS_ORIGIN_DENIED')
        );
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use(
    '/uploads',
    express.static(getUploadsRootDir(), {
      maxAge: '1d',
      setHeaders: (res) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    })
  );

  app.use('/api', healthRouter);
  app.use('/api', catalogRouter);
  app.use('/api', authRouter);
  app.use('/api', cartRouter);
  app.use('/api', orderRouter);
  app.use('/api', notificationRouter);
  app.use('/api', sellerRouter);
  app.use('/api', adminRouter);
  app.use('/api', wishlistRouter);
  app.use('/api', reviewRouter);

  app.use('/api/v1', healthRouter);
  app.use('/api/v1', catalogRouter);
  app.use('/api/v1', authRouter);
  app.use('/api/v1', cartRouter);
  app.use('/api/v1', orderRouter);
  app.use('/api/v1', notificationRouter);
  app.use('/api/v1', sellerRouter);
  app.use('/api/v1', adminRouter);
  app.use('/api/v1', wishlistRouter);
  app.use('/api/v1', reviewRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
