const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'resettoken',
  'passwordresettoken',
  'passwordresettokenhash',
  'authorization',
  'cookie',
  'secret',
  'jwt_secret',
  'smtp_pass',
  'mongodb_uri',
  'street',
  'postalcode',
  'fullname',
  'targetemail',
]);

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  return `${local[0]}***@${domain}`;
}

export function redactSensitiveText(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, 'Bearer [REDACTED]')
    .replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://[REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(password|token|secret|authorization)=([^\s&]+)/gi, '$1=[REDACTED]');
}

export function redactSensitiveObject(
  value: unknown,
  depth = 0
): unknown {
  if (depth > 5 || value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'string') {
    return redactSensitiveText(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveObject(item, depth + 1));
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveObject(val, depth + 1);
      }
    }
    return out;
  }

  return value;
}
