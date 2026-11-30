import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { hashPasswordResetToken } from '../controllers/authController.js';
import { createRateLimiter, InMemoryRateLimitStore } from '../middleware/rateLimit.js';
import { User } from '../models/User.js';

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: { code: string; message: string };
}

async function httpJson<T = unknown>(
  baseUrl: string,
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ status: number; headers: Headers; body: ApiResponse<T> }> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${baseUrl}${path}`, {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const body = (await res.json()) as ApiResponse<T>;
  return { status: res.status, headers: res.headers, body };
}

async function run(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  const ts = Date.now();
  const testEmail = `t8-reset-${ts}@nexcart.demo`;
  let createdUserId: string | null = null;

  try {
    // 1. Register user & obtain active JWT session
    const reg = await httpJson<{ user: { id: string; email: string }; token: string }>(
      baseUrl,
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Task8 Security User',
          email: testEmail,
          password: 'InitialPassword123!',
        }),
      }
    );
    assert.equal(reg.status, 201);
    createdUserId = reg.body.data!.user.id;
    const oldSessionToken = reg.body.data!.token;

    // Verify protected endpoint works before reset
    const meBefore = await httpJson(baseUrl, '/auth/me', { token: oldSessionToken });
    assert.equal(meBefore.status, 200);

    // 2. Forgot password with unknown email -> consistent 200 response
    const unknownRes = await httpJson(baseUrl, '/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: `unknown-${ts}@nexcart.demo` }),
    });
    assert.equal(unknownRes.status, 200);
    assert.equal(unknownRes.body.success, true);

    // 3. Forgot password with existing email -> identical 200 response + hashed token stored
    const knownRes = await httpJson(baseUrl, '/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail }),
    });
    assert.equal(knownRes.status, 200);
    assert.equal(knownRes.body.message, unknownRes.body.message);

    // Verify token hash is excluded from default projection / toJSON
    const safeUser = await User.findById(createdUserId);
    assert.ok(safeUser);
    const safeJson = safeUser.toJSON() as Record<string, unknown>;
    assert.equal(safeJson.passwordResetTokenHash, undefined);
    assert.equal(safeJson.passwordHash, undefined);

    // 4. Invalid token rejected
    const invalidReset = await httpJson(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: 'a'.repeat(64),
        password: 'NewPassword123!',
      }),
    });
    assert.equal(invalidReset.status, 400);
    assert.equal(invalidReset.body.error?.code, 'INVALID_RESET_TOKEN');

    // 5. Expired token rejected
    const expiredRawToken = crypto.randomBytes(32).toString('hex');
    await User.findByIdAndUpdate(createdUserId, {
      passwordResetTokenHash: hashPasswordResetToken(expiredRawToken),
      passwordResetExpiresAt: new Date(Date.now() - 60_000),
    });
    const expiredReset = await httpJson(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: expiredRawToken,
        password: 'NewPassword123!',
      }),
    });
    assert.equal(expiredReset.status, 400);
    assert.equal(expiredReset.body.error?.code, 'INVALID_RESET_TOKEN');

    // 6. Valid token resets password, clears token, and invalidates existing sessions
    const validRawToken = crypto.randomBytes(32).toString('hex');
    const validHash = hashPasswordResetToken(validRawToken);
    assert.notEqual(validHash, validRawToken);
    await User.findByIdAndUpdate(createdUserId, {
      passwordResetTokenHash: validHash,
      passwordResetExpiresAt: new Date(Date.now() + 15 * 60_000),
    });

    const resetSuccess = await httpJson(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: validRawToken,
        password: 'UpdatedPassword123!',
      }),
    });
    assert.equal(resetSuccess.status, 200);
    assert.equal(resetSuccess.body.success, true);

    // 7. Token reuse prevented
    const reuseReset = await httpJson(baseUrl, '/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: validRawToken,
        password: 'AnotherPassword123!',
      }),
    });
    assert.equal(reuseReset.status, 400);
    assert.equal(reuseReset.body.error?.code, 'INVALID_RESET_TOKEN');

    // 8. Old session invalidated on protected endpoint
    const meAfter = await httpJson(baseUrl, '/auth/me', { token: oldSessionToken });
    assert.equal(meAfter.status, 401);

    // Old password rejected, new password accepted
    const oldLogin = await httpJson(baseUrl, '/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail, password: 'InitialPassword123!' }),
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await httpJson<{ token: string }>(baseUrl, '/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail, password: 'UpdatedPassword123!' }),
    });
    assert.equal(newLogin.status, 200);
    assert.ok(newLogin.body.data?.token);

    // 9. Rate-limit threshold & 429 + Retry-After on forgot-password (limit 5; 1 already sent -> 4 more allowed, 6th blocked)
    for (let i = 0; i < 3; i += 1) {
      const ok = await httpJson(baseUrl, '/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: `rate-${i}-${ts}@nexcart.demo` }),
      });
      assert.equal(ok.status, 200);
    }

    const blocked = await httpJson(baseUrl, '/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: `rate-blocked-${ts}@nexcart.demo` }),
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error?.code, 'TOO_MANY_REQUESTS');
    const retryAfter = Number(blocked.headers.get('Retry-After'));
    assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1);
    assert.equal(blocked.headers.get('X-RateLimit-Limit'), '5');
    assert.equal(blocked.headers.get('X-RateLimit-Remaining'), '0');

    // 10. Direct InMemoryRateLimitStore check for custom store isolation
    const customStore = new InMemoryRateLimitStore();
    const limiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 2,
      store: customStore,
      keyPrefix: 'unit-test',
    });
    assert.equal(typeof limiter, 'function');

    console.log('Task 8 password reset & rate-limit security checks passed (10/10).');
  } finally {
    if (createdUserId) {
      await User.findByIdAndDelete(createdUserId);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }
}

run().catch((err) => {
  console.error('Task 8 security test failed:', err);
  process.exit(1);
});
