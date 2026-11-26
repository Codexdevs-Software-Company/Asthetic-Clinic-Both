// Builds the Express app. Separate from server.js so tests can start it on any port with a fixed clock.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { settings } from './config/env.js';
import { apiRoutes } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';

export function createApp({ now = () => Date.now(), origins = settings.allowedOrigins } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', settings.trustProxy);
  app.locals.now = now;
  app.use(helmet());
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || origins.includes('*') || origins.includes(origin)),
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition'],
    maxAge: 600,
  }));
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', apiRoutes());
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
