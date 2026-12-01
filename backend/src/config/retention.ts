/**
 * Data Lifecycle & Retention Configuration (Task 17).
 *
 * Automated purging is only enabled for ephemeral security tokens and
 * user-scoped session/preference artifacts upon account deletion.
 * Retention durations for financial/order snapshots and security audit logs
 * are intentionally left `null` pending formal business/legal policy approval.
 */
export interface RetentionPolicyConfig {
  passwordResetTokenTtlMinutesEnvVar: 'PASSWORD_RESET_EXPIRES_MINUTES';
  purgeOnAccountDeletion: readonly ('Cart' | 'SavedProduct' | 'Notification')[];
  anonymizeOnAccountDeletion: readonly ('User' | 'Order' | 'Review')[];
  orderHistoryRetentionDays: number | null;
  auditLogRetentionDays: number | null;
}

export const DATA_RETENTION_POLICY: RetentionPolicyConfig = {
  passwordResetTokenTtlMinutesEnvVar: 'PASSWORD_RESET_EXPIRES_MINUTES',
  purgeOnAccountDeletion: ['Cart', 'SavedProduct', 'Notification'],
  anonymizeOnAccountDeletion: ['User', 'Order', 'Review'],
  // Pending business/legal approval — never silently purge order history
  orderHistoryRetentionDays: null,
  // Pending business/legal approval — never silently purge security audit logs
  auditLogRetentionDays: null,
};
