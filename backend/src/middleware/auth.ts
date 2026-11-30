import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getDatabaseHealth } from '../config/db.js';
import { env } from '../config/env.js';
import { User, type UserRole } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface JwtPayload {
  sub?: string;
  role?: UserRole;
  tokenVersion?: number;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  return null;
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!getDatabaseHealth().connected) {
      throw new AppError(503, 'Database connection is unavailable', 'DATABASE_UNAVAILABLE');
    }

    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired authentication token', 'UNAUTHORIZED');
    }

    if (!payload.sub) {
      throw new AppError(401, 'Invalid authentication token payload', 'UNAUTHORIZED');
    }

    const user = await User.findById(payload.sub)
      .select('name email role isActive tokenVersion')
      .lean();
    if (!user || !user.isActive) {
      throw new AppError(401, 'User account not found or inactive', 'UNAUTHORIZED');
    }

    if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new AppError(401, 'Session has been invalidated', 'UNAUTHORIZED');
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}
