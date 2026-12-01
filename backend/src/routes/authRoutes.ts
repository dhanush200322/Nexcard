import { Router } from 'express';
import { z } from 'zod';
import {
  deleteMyAccount,
  forgotPassword,
  getMe,
  login,
  logout,
  register,
  resetPassword,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validateRequest } from '../middleware/validate.js';

export const authRouter = Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 40,
  keyPrefix: 'auth:login',
  message: 'Too many sign-in attempts. Please try again later.',
});

const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 45,
  keyPrefix: 'auth:register',
  message: 'Too many registration attempts. Please try again later.',
});

const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'auth:forgot-password',
  message: 'Too many password reset requests. Please try again later.',
});

const resetPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyPrefix: 'auth:reset-password',
  message: 'Too many password reset attempts. Please try again later.',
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

const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address').max(160),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(32, 'Invalid or missing password reset token').max(256),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  })
  .strict();

const deleteAccountSchema = z
  .object({
    password: z.string().min(1, 'Current password is required').max(128),
    confirmPhrase: z.literal('DELETE', {
      error: 'Type DELETE to confirm account deletion',
    }),
  })
  .strict();

authRouter.post(
  '/auth/register',
  registerRateLimiter,
  validateRequest({ body: registerSchema }),
  register
);
authRouter.post(
  '/auth/login',
  loginRateLimiter,
  validateRequest({ body: loginSchema }),
  login
);
authRouter.post(
  '/auth/forgot-password',
  forgotPasswordRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  forgotPassword
);
authRouter.post(
  '/auth/reset-password',
  resetPasswordRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  resetPassword
);
authRouter.post('/auth/logout', logout);
authRouter.get('/auth/me', requireAuth, getMe);
authRouter.delete(
  '/auth/me',
  requireAuth,
  validateRequest({ body: deleteAccountSchema }),
  deleteMyAccount
);
