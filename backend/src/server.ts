import type { Server } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { setServerShuttingDown } from './controllers/healthController.js';
import { closeSocketServer, initSocketServer } from './realtime/socketServer.js';
import { redactSensitiveText } from './utils/privacy.js';

let server: Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  setServerShuttingDown(true);
  console.log(`[NexCart API] Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[NexCart API] Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    await closeSocketServer();
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    console.log('[NexCart API] Shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error(
      '[NexCart API] Error during shutdown:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    process.exit(1);
  }
}

async function start(): Promise<void> {
  try {
    await connectDatabase(env.MONGODB_URI);
    console.log('[NexCart API] MongoDB connected');
  } catch (err) {
    console.error(
      '[NexCart API] Initial MongoDB connection failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    process.exit(1);
  }

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.log(`[NexCart API] Listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
  initSocketServer(server);

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.message : String(reason);
    console.error('[NexCart API] Unhandled rejection:', redactSensitiveText(msg));
  });
  process.on('uncaughtException', (err) => {
    console.error('[NexCart API] Uncaught exception:', redactSensitiveText(err.message));
    void shutdown('uncaughtException');
  });
}

void start();
