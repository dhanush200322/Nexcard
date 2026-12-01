import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';

interface CartItemDto {
  productId: string;
  slug: string;
  title: string;
  unitPriceUsd: number;
  quantity: number;
  maxStock: number;
  variant?: string;
}

interface CartNoticeDto {
  productId: string;
  title: string;
  type: 'price_changed' | 'stock_clamped' | 'removed_unavailable';
  message: string;
}

interface CartDto {
  items: CartItemDto[];
  itemCount: number;
  subtotalUsd: number;
  notices?: CartNoticeDto[];
}

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string };
}

async function api<T = unknown>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const { token, headers, ...rest } = options;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const body = (await res.json()) as ApiEnvelope<T>;
  return { status: res.status, body };
}

async function run(): Promise<void> {
  const ts = Date.now();

  // 1. Unauthenticated cart merge rejected
  const unauth = await api('/cart/merge', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ productId: 'studio-wireless-headphones', quantity: 1 }],
    }),
  });
  assert.equal(unauth.status, 401);
  console.log('✓ 1. Unauthenticated /cart/merge rejected (401)');

  // Register two separate customers to verify ownership isolation
  const userARes = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Task12 User A',
      email: `t12-a-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(userARes.status, 201);
  const tokenA = userARes.body.data!.token;

  const userBRes = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Task12 User B',
      email: `t12-b-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(userBRes.status, 201);
  const tokenB = userBRes.body.data!.token;

  // 2. Client-submitted price rejected by strict schema
  const tampered = await api('/cart/merge', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      items: [
        {
          productId: 'studio-wireless-headphones',
          quantity: 1,
          unitPriceUsd: 0.01,
        },
      ],
    }),
  });
  assert.equal(tampered.status, 400);
  assert.equal(tampered.body.error?.code, 'VALIDATION_ERROR');
  console.log('✓ 2. Client-supplied price fields rejected (400 VALIDATION_ERROR)');

  // 3. Guest cart + empty authenticated cart (User A)
  const mergeEmpty = await api<CartDto>('/cart/merge', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      items: [
        {
          productId: 'studio-wireless-headphones',
          quantity: 2,
          variant: 'Charcoal Slate',
        },
      ],
      idempotencyKey: `t12-merge-1-${ts}`,
    }),
  });
  assert.equal(mergeEmpty.status, 200);
  assert.equal(mergeEmpty.body.data!.items.length, 1);
  assert.equal(mergeEmpty.body.data!.items[0].quantity, 2);
  assert.equal(mergeEmpty.body.data!.items[0].unitPriceUsd, 249);
  assert.equal(mergeEmpty.body.data!.subtotalUsd, 498);
  console.log('✓ 3. Guest cart merged into empty authenticated cart with server price');

  // Verify User B cart remains completely isolated/empty
  const cartB = await api<CartDto>('/cart', { token: tokenB });
  assert.equal(cartB.status, 200);
  assert.equal(cartB.body.data!.items.length, 0);

  // 4. Retry with same idempotencyKey does NOT duplicate quantities
  const retrySame = await api<CartDto>('/cart/merge', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      items: [
        {
          productId: 'studio-wireless-headphones',
          quantity: 2,
          variant: 'Charcoal Slate',
        },
      ],
      idempotencyKey: `t12-merge-1-${ts}`,
    }),
  });
  assert.equal(retrySame.status, 200);
  assert.equal(retrySame.body.meta?.idempotentReplay, true);
  assert.equal(retrySame.body.data!.items[0].quantity, 2);
  console.log('✓ 4. Idempotent retry replay prevented duplicate quantity increment');

  // 5. Merge into existing cart: duplicate variant combines, different variant stays separate,
  //    unavailable/invalid items excluded cleanly, stock limits enforced
  const mergeExisting = await api<CartDto>('/cart/merge', {
    method: 'POST',
    token: tokenA,
    body: JSON.stringify({
      items: [
        {
          productId: 'studio-wireless-headphones',
          quantity: 99, // 2 + 99 -> clamped to product stock / 99 max
          variant: 'Charcoal Slate',
        },
        {
          productId: 'studio-wireless-headphones',
          quantity: 1,
          variant: 'Forest Matte',
        },
        {
          productId: '000000000000000000000000',
          quantity: 1,
        },
        {
          productId: 'invalid!slug',
          quantity: 1,
        },
      ],
      idempotencyKey: `t12-merge-2-${ts}`,
    }),
  });
  assert.equal(mergeExisting.status, 200);
  const items = mergeExisting.body.data!.items;
  assert.equal(items.length, 2);
  const charcoal = items.find((i) => i.variant === 'Charcoal Slate');
  const forest = items.find((i) => i.variant === 'Forest Matte');
  assert.ok(charcoal && forest);
  assert.equal(charcoal.quantity, Math.min(99, charcoal.maxStock));
  assert.equal(forest.quantity, 1);

  const notices = mergeExisting.body.data!.notices ?? [];
  assert.ok(notices.some((n) => n.type === 'stock_clamped'));
  assert.ok(notices.some((n) => n.type === 'removed_unavailable'));
  console.log('✓ 5. Existing cart merge, variant separation, stock clamping, and invalid item exclusion verified');
}

run().catch((err) => {
  console.error('Task 12 cart merge test failed:', err);
  process.exit(1);
});
