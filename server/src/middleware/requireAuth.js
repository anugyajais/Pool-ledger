import { AppError } from '../utils/AppError.js';
import { COOKIE_NAME, verifyToken } from '../utils/session.js';

/** Lets the request through only with a valid login cookie, and puts the user's id on req.userId. */
export function requireAuth(req, _res, next) {
  const userId = verifyToken(req.cookies[COOKIE_NAME]);
  if (!userId) return next(new AppError(401, 'NOT_LOGGED_IN', 'Please log in.'));
  req.userId = userId;
  next();
}
