import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const COOKIE_NAME = 'token';
const SESSION_DAYS = 7; // the cookie and the token share this lifetime

/** httpOnly: page scripts cannot read it. SameSite=Lax: other sites cannot send it with a form post. */
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production', // only sent over HTTPS in production
  maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  path: '/',
};

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: `${SESSION_DAYS}d`,
  });
}

/** Returns the user id from a valid token, or null for a missing, fake or expired one. */
export function verifyToken(token) {
  if (!token) return null;
  try {
    // Fixing the algorithm stops a token from choosing a weaker one for itself.
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
  } catch {
    return null;
  }
}
