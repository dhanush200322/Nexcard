import { Router } from 'express';
import { z } from 'zod';
import { getMe, login, logout, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validateRequest } from '../middleware/validate.js';

export const authRouter = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
});

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();

authRouter.post(
  '/auth/register',
  authRateLimiter,
  validateRequest({ body: registerSchema }),
  register
);
authRouter.post(
  '/auth/login',
  authRateLimiter,
  validateRequest({ body: loginSchema }),
  login
);
authRouter.post('/auth/logout', logout);
authRouter.get('/auth/me', requireAuth, getMe);
