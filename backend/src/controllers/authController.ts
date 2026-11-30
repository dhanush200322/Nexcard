import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getDatabaseHealth } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { sendPasswordResetEmail } from '../utils/email.js';

function signAccessToken(userId: string, role: string, tokenVersion = 0): string {
  return jwt.sign({ sub: userId, role, tokenVersion }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function toSafeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const { name, email, password } = req.body as {
      name: string;
      email: string;
      password: string;
    };

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      throw new AppError(
        409,
        'An account with this email already exists',
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'customer',
    });

    const token = signAccessToken(String(user._id), user.role, user.tokenVersion ?? 0);

    res.status(201).json({
      success: true,
      data: {
        user: toSafeUser(user),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const { email, password } = req.body as {
      email: string;
      password: string;
    };

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user || !user.isActive) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const token = signAccessToken(String(user._id), user.role, user.tokenVersion ?? 0);

    res.status(200).json({
      success: true,
      data: {
        user: toSafeUser(user),
        token,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        const payload = jwt.verify(token, env.JWT_SECRET) as { sub?: string };
        if (payload.sub) {
          await User.findByIdAndUpdate(payload.sub, { $inc: { tokenVersion: 1 } });
        }
      } catch {
        // Token already expired or invalid; still return safe logout response
      }
    }
  }

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

export function getMe(req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

export function hashPasswordResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function getFrontendBaseUrl(): string {
  if (env.FRONTEND_URL) {
    return env.FRONTEND_URL.replace(/\/+$/, '');
  }
  const firstOrigin = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .find(Boolean);
  return (firstOrigin || 'http://localhost:5173').replace(/\/+$/, '');
}

const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account with that email exists, password reset instructions have been prepared.';

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const { email } = req.body as { email: string };
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail });

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashPasswordResetToken(rawToken);
      const expiresMinutes = env.PASSWORD_RESET_EXPIRES_MINUTES;
      const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = expiresAt;
      await user.save();

      const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const delivery = await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        expiresMinutes,
      });

      if (!delivery.delivered && env.NODE_ENV !== 'test') {
        console.warn(
          `[NexCart Auth] Password reset token generated, but email delivery is unconfigured (${delivery.reason ?? 'no transport'}).`
        );
      }
    }

    res.status(200).json({
      success: true,
      message: FORGOT_PASSWORD_GENERIC_MESSAGE,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const { token, password } = req.body as {
      token: string;
      password: string;
    };

    const tokenHash = hashPasswordResetToken(token.trim());
    const now = new Date();

    const candidate = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: now },
      isActive: true,
    })
      .select('_id')
      .lean();

    if (!candidate) {
      throw new AppError(
        400,
        'Password reset token is invalid or has expired',
        'INVALID_RESET_TOKEN'
      );
    }

    const newPasswordHash = await bcrypt.hash(password, 10);

    // Atomically consume the reset token, update the password, and invalidate existing JWT sessions.
    const updated = await User.findOneAndUpdate(
      {
        _id: candidate._id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: now },
        isActive: true,
      },
      {
        $set: {
          passwordHash: newPasswordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
        $inc: { tokenVersion: 1 },
      },
      { new: true }
    );

    if (!updated) {
      throw new AppError(
        400,
        'Password reset token is invalid or has expired',
        'INVALID_RESET_TOKEN'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
}
