import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api';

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

  // 1. Guest access rejected
  const guestGet = await api('/wishlist');
  assert.equal(guestGet.status, 401);
  const guestPost = await api('/wishlist', {
    method: 'POST',
    body: JSON.stringify({ productId: 'studio-wireless-headphones' }),
  });
  assert.equal(guestPost.status, 401);
  console.log('✓ 1. Guest access to wishlist endpoints rejected (401 UNAUTHORIZED)');

  // 2. Register Customer 1 and Customer 2
  const c1Reg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Wishlist Customer 1',
      email: `wl-c1-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(c1Reg.status, 201);
  const c1Token = c1Reg.body.data!.token;

  const c2Reg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Wishlist Customer 2',
      email: `wl-c2-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(c2Reg.status, 201);
  const c2Token = c2Reg.body.data!.token;

  // 3. Invalid & nonexistent product IDs rejected
  const badId = await api('/wishlist', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({ productId: 'invalid!id' }),
  });
  assert.equal(badId.status, 400);
  assert.equal(badId.body.error?.code, 'INVALID_ID');

  const missingProduct = await api('/wishlist', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({ productId: '000000000000000000000000' }),
  });
  assert.equal(missingProduct.status, 404);
  assert.equal(missingProduct.body.error?.code, 'PRODUCT_NOT_FOUND');
  console.log('✓ 2. Invalid and nonexistent product IDs rejected cleanly');

  // 4. Customer 1 saves product, duplicate save handled safely
  const saveRes = await api<{ productId: string; alreadySaved: boolean }>('/wishlist', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({ productId: 'studio-wireless-headphones' }),
  });
  assert.equal(saveRes.status, 201);
  assert.equal(saveRes.body.data?.alreadySaved, false);
  const savedProdId = saveRes.body.data!.productId;

  const dupRes = await api<{ productId: string; alreadySaved: boolean }>('/wishlist', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({ productId: savedProdId }),
  });
  assert.equal(dupRes.status, 200);
  assert.equal(dupRes.body.data?.alreadySaved, true);
  console.log('✓ 3. Customer saved product and duplicate save handled idempotently');

  // 5. Retrieve wishlist and check saved status
  const listRes = await api<Array<{ productId: string; slug: string; available: boolean }>>(
    '/wishlist',
    { token: c1Token }
  );
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.data?.length, 1);
  assert.equal(listRes.body.data?.[0].slug, 'studio-wireless-headphones');
  assert.equal(listRes.body.data?.[0].available, true);

  const checkTrue = await api<{ saved: boolean }>(`/wishlist/check/${savedProdId}`, {
    token: c1Token,
  });
  assert.equal(checkTrue.status, 200);
  assert.equal(checkTrue.body.data?.saved, true);
  console.log('✓ 4. Wishlist retrieval and saved status check verified');

  // 6. Customer 2 isolation
  const c2List = await api<unknown[]>('/wishlist', { token: c2Token });
  assert.equal(c2List.status, 200);
  assert.equal(c2List.body.data?.length, 0);

  const c2Delete = await api(`/wishlist/${savedProdId}`, {
    method: 'DELETE',
    token: c2Token,
  });
  assert.equal(c2Delete.status, 404);
  console.log('✓ 5. Cross-customer wishlist isolation verified');

  // 7. Customer 1 removes saved item
  const delRes = await api(`/wishlist/${savedProdId}`, {
    method: 'DELETE',
    token: c1Token,
  });
  assert.equal(delRes.status, 200);

  const checkFalse = await api<{ saved: boolean }>(`/wishlist/check/${savedProdId}`, {
    token: c1Token,
  });
  assert.equal(checkFalse.status, 200);
  assert.equal(checkFalse.body.data?.saved, false);
  console.log('✓ 6. Customer removed saved product and verified empty state');
}

run().catch((err) => {
  console.error('Wishlist test failed:', err);
  process.exit(1);
});
