/**
 * Base class for expected errors. Anything that extends AppError is a handled
 * failure mode — the error middleware formats it and returns a clean JSON body.
 * Anything that DOESN'T extend AppError is treated as a 500 and logged as a bug.
 */
export class AppError extends Error {
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details, cause } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
    if (cause) this.cause = cause;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(details) {
    super('Validation failed', { status: 400, code: 'VALIDATION_ERROR', details });
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, { status: 404, code: 'NOT_FOUND' });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, { status: 401, code: 'UNAUTHORIZED' });
  }
}

export class RateLimitError extends AppError {
  constructor() {
    super('Too many requests', { status: 429, code: 'RATE_LIMITED' });
  }
}

export class UpstreamError extends AppError {
  constructor(provider, cause) {
    super(`Upstream service unavailable: ${provider}`, {
      status: 502,
      code: 'UPSTREAM_ERROR',
      details: { provider },
      cause,
    });
  }
}
