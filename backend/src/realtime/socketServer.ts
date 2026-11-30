import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import { User, type UserRole } from '../models/User.js';

interface SocketJwtPayload {
  sub?: string;
  role?: UserRole;
  tokenVersion?: number;
}

export interface AuthenticatedSocketData {
  userId: string;
  role: UserRole;
}

let ioInstance: SocketIOServer | null = null;

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  const headerAuth = socket.handshake.headers.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    const token = headerAuth.slice(7).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

export function getPrivateUserRoom(userId: string): string {
  return `user:${userId}`;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      let payload: SocketJwtPayload;
      try {
        payload = jwt.verify(token, env.JWT_SECRET) as SocketJwtPayload;
      } catch {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      if (!payload.sub) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const user = await User.findById(payload.sub)
        .select('role isActive tokenVersion')
        .lean();
      if (!user || !user.isActive) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      socket.data.user = {
        userId: String(user._id),
        role: user.role,
      } satisfies AuthenticatedSocketData;

      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const authUser = socket.data.user as AuthenticatedSocketData | undefined;
    if (!authUser) {
      socket.disconnect(true);
      return;
    }

    const privateRoom = getPrivateUserRoom(authUser.userId);
    void socket.join(privateRoom);
    socket.emit('realtime:ready', { userId: authUser.userId });

    // Reject any client attempt to join another user's private room
    socket.on('room:join', (_requestedRoom: unknown, ack?: (res: unknown) => void) => {
      if (typeof ack === 'function') {
        ack({ ok: false, code: 'FORBIDDEN_ROOM_ACCESS' });
      }
      socket.emit('realtime:error', {
        code: 'FORBIDDEN_ROOM_ACCESS',
        message: 'Clients cannot join custom rooms',
      });
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export function closeSocketServer(): Promise<void> {
  if (!ioInstance) return Promise.resolve();
  const current = ioInstance;
  ioInstance = null;
  return new Promise((resolve) => {
    current.close(() => resolve());
  });
}

export function emitUserNotification(userId: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(getPrivateUserRoom(userId)).emit('notification:new', payload);
}
