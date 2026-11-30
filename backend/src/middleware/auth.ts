import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getDatabaseHealth } from '../config/db.js';
import { env } from '../config/env.js';
import { SellerProfile, type ISellerProfile } from '../models/SellerProfile.js';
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
      sellerProfile?: ISellerProfile;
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

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'Insufficient permissions for this action', 'FORBIDDEN'));
      return;
    }

    next();
  };
}

export async function requireApprovedSeller(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const profile = await SellerProfile.findOne({ userId: req.user.id });
    if (!profile) {
      throw new AppError(
        403,
        'Seller application required before accessing seller workspace',
        'SELLER_PROFILE_REQUIRED'
      );
    }

    if (profile.status === 'pending' || req.user.role === 'seller_pending') {
      throw new AppError(
        403,
        'Seller application is pending admin approval',
        'SELLER_PENDING_APPROVAL'
      );
    }

    if (profile.status === 'rejected') {
      throw new AppError(
        403,
        'Seller application was rejected and cannot publish products',
        'SELLER_REJECTED'
      );
    }

    if (req.user.role !== 'seller_approved') {
      throw new AppError(403, 'Approved seller role required', 'FORBIDDEN');
    }

    req.sellerProfile = profile;
    next();
  } catch (err) {
    next(err);
  }
}
