import { AuditLog, type AuditEntityType } from '../models/AuditLog.js';
import type { AuthenticatedUser } from '../middleware/auth.js';

export async function recordAuditLog(params: {
  actor: AuthenticatedUser;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await AuditLog.create({
    actorId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    metadata: params.metadata ?? {},
  });
}
