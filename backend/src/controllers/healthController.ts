import type { Request, Response } from 'express';
import { getDatabaseHealth } from '../config/db.js';

export function getHealth(_req: Request, res: Response): void {
  const db = getDatabaseHealth();
  const statusCode = db.connected ? 200 : 503;

  res.status(statusCode).json({
    success: db.connected,
    status: db.connected ? 'ok' : 'degraded',
    service: 'nexcart-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: db,
  });
}
