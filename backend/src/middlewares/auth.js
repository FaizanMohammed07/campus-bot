import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { UnauthorizedError } from '../utils/errors.js';

export function signAdminToken(admin) {
  return jwt.sign(
    { sub: admin._id.toString(), email: admin.email, role: admin.role },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
}

/**
 * Guards admin routes. Accepts `Authorization: Bearer <token>`. On success
 * attaches `req.admin = { id, email, role }` for downstream handlers.
 */
export function requireAdmin(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new UnauthorizedError('Missing bearer token'));
  }
  try {
    const payload = jwt.verify(token, config.JWT_SECRET);
    req.admin = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.admin) return next(new UnauthorizedError());
    if (!roles.includes(req.admin.role)) {
      return next(new UnauthorizedError('Insufficient role'));
    }
    next();
  };
}
