import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { validateEnv } from '../config/env.js';
import {
  getReadiness,
  isServerShuttingDown,
  setServerShuttingDown,
} from '../controllers/healthController.js';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';

async function run(): Promise<void> {
  // 1. Production environment validation checks
  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.example.net/nexcart',
        JWT_SECRET: 'nexcart-dev-jwt-secret-change-in-production-2026',
        CORS_ORIGIN: 'https://shop.example.com',
      }),
    /development or placeholder/i,
    'Production must reject placeholder JWT_SECRET'
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.example.net/nexcart',
        JWT_SECRET: 'short-secret-16ch',
        CORS_ORIGIN: 'https://shop.example.com',
      }),
    /at least 32 characters/i,
    'Production must enforce 32+ char JWT_SECRET'
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        MONGODB_URI: 'mongodb+srv://cluster.example.net/nexcart',
        JWT_SECRET: 'a-very-strong-production-jwt-secret-key-2026-xyz',
        CORS_ORIGIN: '*',
      }),
    /wildcard/i,
    'Production must reject wildcard CORS_ORIGIN'
  );

  const validProd = validateEnv({
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb+srv://cluster.example.net/nexcart',
    JWT_SECRET: 'a-very-strong-production-jwt-secret-key-2026-xyz',
    CORS_ORIGIN: 'https://shop.example.com,https://admin.example.com',
    TRUST_PROXY: '1',
  });
  assert.equal(validProd.NODE_ENV, 'production');
  assert.equal(validProd.TRUST_PROXY, 1);
  console.log('1. Production environment validation checks: PASS');

  // 2. Health & Readiness HTTP endpoints
  const healthRes = await fetch(`${BASE_URL}/health`);
  assert.equal(healthRes.status, 200);
  const healthBody = (await healthRes.json()) as {
    success: boolean;
    status: string;
    database: { connected: boolean; state: string; dbName?: string };
  };
  assert.equal(healthBody.success, true);
  assert.equal(healthBody.status, 'ok');
  assert.equal(healthBody.database.connected, true);
  assert.equal(
    healthBody.database.dbName,
    undefined,
    'Public health endpoint must not expose internal dbName'
  );

  const readyRes = await fetch(`${BASE_URL}/ready`);
  assert.equal(readyRes.status, 200);
  const readyBody = (await readyRes.json()) as {
    success: boolean;
    ready: boolean;
    status: string;
  };
  assert.equal(readyBody.success, true);
  assert.equal(readyBody.ready, true);
  assert.equal(readyBody.status, 'ready');
  console.log('2. Health & Readiness endpoints verified: PASS');

  // 3. Shutdown readiness state transition
  let capturedStatus = 0;
  let capturedJson: Record<string, unknown> = {};
  const mockRes = {
    status(code: number) {
      capturedStatus = code;
      return this;
    },
    json(payload: Record<string, unknown>) {
      capturedJson = payload;
      return this;
    },
  } as unknown as Response;

  setServerShuttingDown(true);
  assert.equal(isServerShuttingDown(), true);
  getReadiness({} as Request, mockRes);
  assert.equal(capturedStatus, 503);
  assert.equal(capturedJson.ready, false);
  assert.equal(capturedJson.status, 'shutting_down');
  setServerShuttingDown(false);
  console.log('3. Graceful shutdown readiness transition verified: PASS');

  // 4. Security headers & CORS rejection
  assert.equal(healthRes.headers.get('x-powered-by'), null);
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(
    healthRes.headers.get('referrer-policy'),
    'strict-origin-when-cross-origin'
  );

  const badOriginRes = await fetch(`${BASE_URL}/health`, {
    headers: { Origin: 'https://untrusted-origin.example.com' },
  });
  assert.equal(badOriginRes.status, 403);
  const badOriginBody = (await badOriginRes.json()) as {
    success: boolean;
    error?: { code?: string };
  };
  assert.equal(badOriginBody.success, false);
  assert.equal(badOriginBody.error?.code, 'CORS_ORIGIN_DENIED');
  console.log('4. Security headers and CORS rejection verified: PASS');

  // 5. Frontend production bundle secret scan
  const distAssetsDir = path.resolve(process.cwd(), '../frontend/dist/assets');
  if (fs.existsSync(distAssetsDir)) {
    const jsFiles = fs
      .readdirSync(distAssetsDir)
      .filter((name) => name.endsWith('.js'));
    assert.ok(jsFiles.length > 0, 'Expected built frontend JS assets');

    const forbiddenPatterns = [
      'mongodb+srv://',
      'JWT_SECRET',
      'SMTP_PASS',
      'ADMIN_SEED_PASSWORD',
    ];
    for (const file of jsFiles) {
      const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
      for (const pattern of forbiddenPatterns) {
        assert.ok(
          !content.includes(pattern),
          `Frontend bundle ${file} must not contain ${pattern}`
        );
      }
    }
    console.log(`5. Frontend production bundle secret scan (${jsFiles.length} JS files): PASS`);
  } else {
    throw new Error(`Frontend dist/assets directory not found at ${distAssetsDir}`);
  }

  console.log('ALL TASK 18 PRODUCTION READINESS TESTS PASSED (5/5)');
}

run().catch((err) => {
  console.error('Task 18 production readiness test failed:', err);
  process.exit(1);
});
