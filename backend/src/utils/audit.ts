import { AuditLog, type AuditEntityType } from '../models/AuditLog.js';
import type { AuthenticatedUser } from '../middleware/auth.js';
import { redactSensitiveObject } from './privacy.js';

export async function recordAuditLog(params: {
  actor: AuthenticatedUser;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const sanitizedMetadata =
    (redactSensitiveObject(params.metadata ?? {}) as Record<string, unknown>) ?? {};

  await AuditLog.create({
    actorId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    metadata: sanitizedMetadata,
  });
}
