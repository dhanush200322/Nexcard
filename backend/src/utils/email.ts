import { env } from '../config/env.js';

export interface PasswordResetEmailPayload {
  to: string;
  name: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  mode: 'smtp' | 'unconfigured';
  reason?: string;
}

/**
 * Checks whether SMTP environment variables are configured.
 * Note: An SMTP client dependency (such as nodemailer) is not installed in this
 * project, so delivery remains disabled until a transport provider is approved
 * and configured.
 */
export function isEmailDeliveryConfigured(): boolean {
  return Boolean(
    env.SMTP_HOST &&
      env.SMTP_PORT &&
      env.SMTP_USER &&
      env.SMTP_PASS &&
      env.SMTP_FROM
  );
}

/**
 * Sends a password-reset email when an email transport is configured.
 * Never logs reset tokens, reset URLs, or credentials.
 */
export async function sendPasswordResetEmail(
  _payload: PasswordResetEmailPayload
): Promise<EmailDeliveryResult> {
  if (!isEmailDeliveryConfigured()) {
    return {
      delivered: false,
      mode: 'unconfigured',
      reason: 'SMTP configuration is incomplete (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).',
    };
  }

  return {
    delivered: false,
    mode: 'unconfigured',
    reason: 'SMTP environment variables are present, but no email transport SDK is installed.',
  };
}
