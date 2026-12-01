import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * Abstract store interface for rate limiting.
 * The default implementation (`InMemoryRateLimitStore`) is process-local and
 * suitable for single-instance deployments. Multi-instance deployments can pass
 * a shared store (e.g. Redis-backed) without changing `createRateLimiter`'s API.
 */
export interface RateLimitStore {
  increment(key: string, windowMs: number, now?: number): Promise<RateLimitEntry> | RateLimitEntry;
  reset?(key?: string): Promise<void> | void;
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, RateLimitEntry>();
  private readonly maxEntries: number;

  constructor(maxEntries = 10_000) {
    this.maxEntries = maxEntries;
  }

  increment(key: string, windowMs: number, now = Date.now()): RateLimitEntry {
    const existing = this.buckets.get(key);

    if (!existing || now > existing.resetAt) {
      if (this.buckets.size >= this.maxEntries) {
        this.pruneExpired(now);
      }
      const fresh: RateLimitEntry = { count: 1, resetAt: now + windowMs };
      this.buckets.set(key, fresh);
      return fresh;
    }

    existing.count += 1;
    return existing;
  }

  reset(key?: string): void {
    if (key) {
      this.buckets.delete(key);
      return;
    }
    this.buckets.clear();
  }

  private pruneExpired(now: number): void {
    for (const [bucketKey, entry] of this.buckets.entries()) {
      if (now > entry.resetAt) {
        this.buckets.delete(bucketKey);
      }
    }
  }
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyPrefix?: string;
  keyGenerator?: (req: Request) => string;
  store?: RateLimitStore;
}

export function getClientIpKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export function getUserOrIpKey(req: Request): string {
  return req.user?.id ? `user:${req.user.id}` : `ip:${getClientIpKey(req)}`;
}

const registeredStores = new Set<RateLimitStore>();

export async function resetRateLimitStoresForTesting(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('resetRateLimitStoresForTesting is restricted to NODE_ENV=test');
  }
  for (const store of registeredStores) {
    await store.reset?.();
  }
}

export function createRateLimiter(options: RateLimiterOptions) {
  const store = options.store ?? new InMemoryRateLimitStore();
  registeredStores.add(store);
  const keyPrefix = options.keyPrefix ? `${options.keyPrefix}:` : '';
  const message =
    options.message ?? 'Too many requests. Please try again later.';

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawKey = options.keyGenerator ? options.keyGenerator(req) : getClientIpKey(req);
      const key = `${keyPrefix}${rawKey}`;
      const now = Date.now();
      const entry = await store.increment(key, options.windowMs, now);

      const remaining = Math.max(0, options.maxRequests - entry.count);
      const resetEpochSec = Math.ceil(entry.resetAt / 1000);
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      res.setHeader('X-RateLimit-Reset', String(resetEpochSec));

      if (entry.count > options.maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        next(new AppError(429, message, 'TOO_MANY_REQUESTS'));
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
