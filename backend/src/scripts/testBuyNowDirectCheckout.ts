import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';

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
  const email = `buynow-${ts}@nexcart.demo`;
  const password = 'NexCartPass123!';

  // 1. Unauthenticated direct Buy Now rejected (401)
  const unauth = await api('/orders/demo', {
    method: 'POST',
    body: JSON.stringify({
      currency: 'USD',
      directItem: { productId: 'studio-wireless-headphones', quantity: 1 },
      shippingAddress: {
        fullName: 'Guest',
        email: 'guest@nexcart.demo',
        street: '100 Main St',
        city: 'Austin',
        postalCode: '78701',
        country: 'US',
      },
    }),
  });
  assert.equal(unauth.status, 401);
  console.log('1. Unauthenticated Buy Now rejected (401): PASS');

  // 2. Register customer and add an existing item to cart
  const reg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Buy Now Customer', email, password }),
  });
  assert.equal(reg.status, 201);
  const token = reg.body.data!.token;

  const productsRes = await api<Array<{ _id: string; slug: string; priceUsd: number; stock: number }>>(
    '/products?limit=6'
  );
  assert.equal(productsRes.status, 200);
  const items = productsRes.body.data!;
  const cartProduct = items[0];
  const buyNowProduct = items.find((p) => p._id !== cartProduct._id && p.stock >= 2) ?? items[0];

  const addCart = await api('/cart', {
    method: 'POST',
    token,
    body: JSON.stringify({ productId: cartProduct._id, quantity: 1 }),
  });
  assert.equal(addCart.status, 200);

  // 3. Reject nonexistent product & insufficient stock
  const missingProd = await api('/orders/demo', {
    method: 'POST',
    token,
    body: JSON.stringify({
      currency: 'USD',
      directItem: { productId: 'nonexistent-buy-now-slug', quantity: 1 },
      shippingAddress: {
        fullName: 'Buy Now Customer',
        email,
        street: '100 Main St',
        city: 'Austin',
        postalCode: '78701',
        country: 'US',
      },
    }),
  });
  assert.equal(missingProd.status, 400);
  assert.equal(missingProd.body.error?.code, 'PRODUCT_UNAVAILABLE');

  const overStock = await api('/orders/demo', {
    method: 'POST',
    token,
    body: JSON.stringify({
      currency: 'USD',
      directItem: { productId: buyNowProduct._id, quantity: 20 },
      shippingAddress: {
        fullName: 'Buy Now Customer',
        email,
        street: '100 Main St',
        city: 'Austin',
        postalCode: '78701',
        country: 'US',
      },
    }),
  });
  if (buyNowProduct.stock < 20) {
    assert.equal(overStock.status, 400);
    assert.equal(overStock.body.error?.code, 'INSUFFICIENT_STOCK');
  }
  console.log('2. Product & stock validation on Buy Now verified: PASS');

  // 4. Place direct Buy Now order with server price & idempotency, preserving existing cart
  const idemKey = `buynow-idem-${ts}`;
  const orderPayload = {
    currency: 'USD',
    idempotencyKey: idemKey,
    directItem: {
      productId: buyNowProduct._id,
      quantity: 2,
      variant: 'Forest Matte',
    },
    shippingAddress: {
      fullName: 'Buy Now Customer',
      email,
      street: '100 Main St',
      city: 'Austin',
      postalCode: '78701',
      country: 'US',
    },
  };

  const order1 = await api<{
    id: string;
    paymentMode: string;
    totalUsd: number;
    items: Array<{ productId: string; quantity: number; unitPriceUsd: number }>;
  }>('/orders/demo', {
    method: 'POST',
    token,
    body: JSON.stringify(orderPayload),
  });
  assert.equal(order1.status, 201);
  assert.equal(order1.body.data?.paymentMode, 'DEMO_UNPAID');
  assert.equal(
    order1.body.data?.totalUsd,
    Number((buyNowProduct.priceUsd * 2).toFixed(2))
  );
  assert.equal(order1.body.data?.items[0].quantity, 2);

  // Idempotent replay
  const orderReplay = await api<{ id: string }>('/orders/demo', {
    method: 'POST',
    token,
    body: JSON.stringify(orderPayload),
  });
  assert.equal(orderReplay.status, 200);
  assert.equal(orderReplay.body.data?.id, order1.body.data?.id);
  assert.equal(orderReplay.body.meta?.idempotentReplay, true);

  // Existing cart item must remain untouched!
  const cartAfter = await api<{ items: Array<{ productId: string; quantity: number }> }>('/cart', {
    token,
  });
  assert.equal(cartAfter.status, 200);
  assert.equal(cartAfter.body.data?.items.length, 1);
  assert.equal(cartAfter.body.data?.items[0].productId, cartProduct._id);
  console.log('3. Direct Buy Now order, server price, idempotency, and cart preservation: PASS');

  console.log('ALL BUY NOW DIRECT CHECKOUT TESTS PASSED (3/3)');
}

run().catch((err) => {
  console.error('Buy Now direct checkout test failed:', err);
  process.exit(1);
});
