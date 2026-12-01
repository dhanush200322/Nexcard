import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .refine(
      (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
      'MONGODB_URI must be a valid MongoDB connection URI'
    ),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('nexcart-dev-jwt-secret-change-in-production-2026'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  FRONTEND_URL: z.string().trim().optional(),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().trim().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

const INSECURE_SECRET_MARKERS = [
  'change-in-production',
  'replace-with',
  'nexcart-dev-jwt-secret',
];

export function validateEnv(rawEnv: NodeJS.ProcessEnv): AppEnv {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;

  if (data.NODE_ENV === 'production') {
    if (!rawEnv.JWT_SECRET || rawEnv.JWT_SECRET.trim().length < 32) {
      throw new Error(
        'JWT_SECRET must be explicitly set and at least 32 characters in production'
      );
    }

    const loweredSecret = data.JWT_SECRET.toLowerCase();
    if (INSECURE_SECRET_MARKERS.some((marker) => loweredSecret.includes(marker))) {
      throw new Error('JWT_SECRET must not use a development or placeholder value in production');
    }

    if (!rawEnv.CORS_ORIGIN || rawEnv.CORS_ORIGIN.trim().length === 0) {
      throw new Error('CORS_ORIGIN must be explicitly set in production');
    }

    const origins = data.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (origins.length === 0 || origins.includes('*')) {
      throw new Error(
        'CORS_ORIGIN must specify explicit origin(s) and cannot use wildcard "*" in production'
      );
    }

    for (const origin of origins) {
      let parsedOrigin: URL;
      try {
        parsedOrigin = new URL(origin);
      } catch {
        throw new Error(`CORS_ORIGIN contains an invalid URL: ${origin}`);
      }
      if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
        throw new Error(`CORS_ORIGIN must use http or https protocol: ${origin}`);
      }
    }
  }

  return data;
}

export const env = validateEnv(process.env);
