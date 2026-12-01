import { spawn } from 'node:child_process';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

const SUITES = [
  { name: 'test:buy-now', script: 'src/scripts/testBuyNowDirectCheckout.ts' },
  { name: 'test:prod', script: 'src/scripts/testProductionReadinessTask18.ts' },
  { name: 'test:privacy', script: 'src/scripts/testPrivacyLifecycleTask17.ts' },
  { name: 'test:categories', script: 'src/scripts/testCategoryHierarchyTask15.ts' },
  { name: 'test:cart-merge', script: 'src/scripts/testCartMergeTask12.ts' },
  { name: 'test:admin-reviews', script: 'src/scripts/testAdminReviewsTask11.ts' },
  { name: 'test:security', script: 'src/scripts/testPasswordResetTask8.ts' },
  { name: 'test:admin', script: 'src/scripts/testAdminTask7.ts' },
  { name: 'test:task6', script: 'src/scripts/testTask6.ts' },
  { name: 'test:reviews', script: 'src/scripts/testReviews.ts' },
  { name: 'test:wishlist', script: 'src/scripts/testWishlist.ts' },
  { name: 'test:seller-media', script: 'src/scripts/testSellerMedia.ts' },
  { name: 'test:realtime', script: 'src/scripts/testRealtime.ts' },
] as const;

function runChildScript(scriptPath: string, apiBaseUrl: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--import', 'tsx', scriptPath],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          NODE_ENV: 'test',
          TEST_API_BASE_URL: apiBaseUrl,
        },
      }
    );
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Suite ${scriptPath} exited with code ${code ?? 'unknown'}`));
      }
    });
  });
}

async function main(): Promise<void> {
  const [{ createApp }, { connectDatabase, disconnectDatabase }, { env }, { resetRateLimitStoresForTesting }, { closeSocketServer, initSocketServer }] =
    await Promise.all([
      import('../app.js'),
      import('../config/db.js'),
      import('../config/env.js'),
      import('../middleware/rateLimit.js'),
      import('../realtime/socketServer.js'),
    ]);

  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  initSocketServer(server);

  const address = server.address() as AddressInfo;
  const apiBaseUrl = `http://127.0.0.1:${address.port}/api/v1`;
  console.log(`[NexCart Test Runner] Isolated test server listening at ${apiBaseUrl}`);

  try {
    for (const suite of SUITES) {
      await resetRateLimitStoresForTesting();
      console.log(`\n=== Running ${suite.name} (${suite.script}) ===`);
      await runChildScript(suite.script, apiBaseUrl);
    }
    console.log(`\n[NexCart Test Runner] All ${SUITES.length}/${SUITES.length} backend suites passed.`);
  } finally {
    await closeSocketServer();
    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('[NexCart Test Runner] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
