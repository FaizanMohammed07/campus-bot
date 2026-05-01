import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import { config, isProd } from './config/index.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/error.js';
import { publicLimiter } from './middlewares/rateLimit.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // we're behind nginx/proxy in prod

  app.use(
    helmet({
      // Frontend serves its own CSP via meta tag; API doesn't need one.
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: config.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
      exposedHeaders: [
        'X-Transcript',
        'X-Response-Text',
        'X-Response-Model',
        'X-Response-Latency-Ms',
        'X-Response-Source',
      ],
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // Request logging — structured JSON in prod, dev-friendly in dev.
  app.use(
    morgan(isProd ? 'combined' : 'dev', {
      stream: { write: (msg) => logger.info(msg.trim()) },
      skip: (req) => req.path === '/api/health', // don't spam uptime pings
    })
  );

  // Rate limit all /api traffic. Specific routes can layer tighter limits.
  app.use('/api', publicLimiter);

  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
