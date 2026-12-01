import type { Request, Response } from 'express';
import { getDatabaseHealth } from '../config/db.js';

let shuttingDown = false;

export function setServerShuttingDown(value: boolean): void {
  shuttingDown = value;
}

export function isServerShuttingDown(): boolean {
  return shuttingDown;
}

export function getHealth(_req: Request, res: Response): void {
  const db = getDatabaseHealth();
  const isHealthy = db.connected && !shuttingDown;
  const statusCode = isHealthy ? 200 : 503;

  res.status(statusCode).json({
    success: isHealthy,
    status: isHealthy ? 'ok' : 'degraded',
    service: 'nexcart-api',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      connected: db.connected,
      state: db.state,
    },
  });
}

export function getReadiness(_req: Request, res: Response): void {
  const db = getDatabaseHealth();
  const ready = db.connected && !shuttingDown;

  res.status(ready ? 200 : 503).json({
    success: ready,
    ready,
    status: shuttingDown ? 'shutting_down' : ready ? 'ready' : 'unavailable',
    timestamp: new Date().toISOString(),
  });
}
