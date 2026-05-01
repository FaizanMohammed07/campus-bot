/**
 * Wraps an async route handler so thrown errors flow into Express's error
 * middleware instead of becoming unhandled promise rejections.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export const ok = (res, data, meta) => res.json({ ok: true, data, ...(meta && { meta }) });
export const created = (res, data) => res.status(201).json({ ok: true, data });
