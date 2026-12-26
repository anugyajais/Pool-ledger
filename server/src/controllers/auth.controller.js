import { z } from 'zod';
import * as authService from '../services/auth.service.js';
import { COOKIE_NAME, cookieOptions, signToken } from '../utils/session.js';

// z.string() also rejects objects such as { "$gt": "" }, which could otherwise reach a MongoDB query.
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const registerSchema = z.object({
  name: z.string().trim().min(1, 'is required').max(60),
  email,
  password: z
    .string()
    .min(8, 'must be at least 8 characters')
    .max(72, 'must be at most 72 characters')
    // bcrypt ignores everything after 72 bytes, and some characters take up to 4 bytes.
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'is too long'),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'is required'),
});

export async function register(req, res) {
  const user = await authService.register(registerSchema.parse(req.body));
  res.cookie(COOKIE_NAME, signToken(user.id), cookieOptions);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const user = await authService.login(loginSchema.parse(req.body));
  res.cookie(COOKIE_NAME, signToken(user.id), cookieOptions);
  res.json({ user });
}

export function logout(_req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.status(204).end();
}

export async function me(req, res) {
  res.json({ user: await authService.getUser(req.userId) });
}
