import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { isProd } from '../config/index.js';

export function notFound(_req, res) {
  res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    // Expected errors — logged at info, response is structured.
    logger.info(
      { code: err.code, status: err.status, path: req.path, details: err.details },
      err.message
    );
    return res.status(err.status).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && { details: err.details }),
      },
    });
  }

  // Unexpected — log stack at error level. Never leak internals in prod.
  logger.error({ err: err.stack || err, path: req.path }, 'unhandled error');
  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: isProd ? 'Something went wrong' : err.message,
    },
  });
}
