import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api';
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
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

async function registerApprovedSeller(
  adminToken: string,
  label: string,
  ts: number
): Promise<{ token: string }> {
  const reg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: `T6 Seller ${label}`,
      email: `t6-s-${label}-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(reg.status, 201);
  const token = reg.body.data!.token;

  const appRes = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token,
    body: JSON.stringify({
      storeName: `T6 Studio ${label} ${ts}`,
      specialty: 'Audio & Desk',
      location: 'Seattle, WA',
    }),
  });
  assert.equal(appRes.status, 201);

  const approve = await api(`/admin/seller-applications/${appRes.body.data!._id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approve.status, 200);
  return { token };
}

async function run(): Promise<void> {
  const ts = Date.now();

  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  const seller1 = await registerApprovedSeller(adminToken, '1', ts);
  const seller2 = await registerApprovedSeller(adminToken, '2', ts);

  const p1 = await api<{ _id: string }>('/seller/products', {
    method: 'POST',
    token: seller1.token,
    body: JSON.stringify({
      title: `T6 Item One ${ts}`,
      categorySlug: 'audio-studio',
      priceUsd: 100,
      stock: 10,
      visualKind: 'headphones',
      visualTag: 'AUDIO',
      status: 'active',
    }),
  });
  assert.equal(p1.status, 201);
  const p1Id = p1.body.data!._id;

  const p2 = await api<{ _id: string }>('/seller/products', {
    method: 'POST',
    token: seller2.token,
    body: JSON.stringify({
      title: `T6 Item Two ${ts}`,
      categorySlug: 'electronics-tech',
      priceUsd: 80,
      stock: 10,
      visualKind: 'lamp',
      visualTag: 'LIGHT',
      status: 'active',
    }),
  });
  assert.equal(p2.status, 201);
  const p2Id = p2.body.data!._id;

  const custReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'T6 Customer',
      email: `t6-cust-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(custReg.status, 201);
  const custToken = custReg.body.data!.token;

  const otherCustReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'T6 Other Customer',
      email: `t6-other-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(otherCustReg.status, 201);
  const otherToken = otherCustReg.body.data!.token;

  // 1. Multi-item order: delivering 1 item must NOT mark entire order Delivered
  await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: p1Id, quantity: 1 }),
  });
  await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: p2Id, quantity: 1 }),
  });

  const orderRes = await api<{ id: string; status: string }>('/orders/demo', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({
      shippingAddress: {
        fullName: 'T6 Customer',
        email: `t6-cust-${ts}@nexcart.demo`,
        street: '123 Pine St',
        city: 'Seattle',
        postalCode: '98101',
        country: 'USA',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  // Seller 1 advances Item 1 all the way to Delivered
  for (const nextStatus of ['Confirmed', 'Shipped', 'Delivered'] as const) {
    const step = await api<{ lineStatus: string; orderStatus: string }>(
      `/seller/orders/${orderId}/items/${p1Id}/status`,
      {
        method: 'PATCH',
        token: seller1.token,
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    assert.equal(step.status, 200);
  }

  const partialDetail = await api<{
    status: string;
    items: Array<{ productId: string; lineStatus: string }>;
  }>(`/orders/${orderId}`, { token: custToken });
  assert.equal(partialDetail.status, 200);
  assert.equal(partialDetail.body.data?.status, 'Placed');
  const line1 = partialDetail.body.data?.items.find((i) => i.productId === p1Id);
  const line2 = partialDetail.body.data?.items.find((i) => i.productId === p2Id);
  assert.equal(line1?.lineStatus, 'Delivered');
  assert.equal(line2?.lineStatus, 'Placed');
  console.log('✓ 1. Multi-item order stays Placed while only 1 line is Delivered');

  // Seller 2 advances Item 2 to Delivered -> overall order becomes Delivered
  for (const nextStatus of ['Confirmed', 'Shipped', 'Delivered'] as const) {
    await api(`/seller/orders/${orderId}/items/${p2Id}/status`, {
      method: 'PATCH',
      token: seller2.token,
      body: JSON.stringify({ status: nextStatus }),
    });
  }
  const fullDetail = await api<{ status: string }>(`/orders/${orderId}`, { token: custToken });
  assert.equal(fullDetail.body.data?.status, 'Delivered');
  console.log('✓ 2. Multi-item order advances to Delivered once all lines are Delivered');

  // 2. Customer order ownership & pagination
  const crossOrder = await api(`/orders/${orderId}`, { token: otherToken });
  assert.equal(crossOrder.status, 404);

  const paged = await api<unknown[]>('/orders?page=1&limit=1', { token: custToken });
  assert.equal(paged.status, 200);
  assert.equal(paged.body.data?.length, 1);
  assert.equal(paged.body.pagination?.total, 1);
  console.log('✓ 3. Order detail ownership isolation and pagination verified');

  // 3. Cart reconciliation notices (price_changed + stock_clamped)
  await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: p1Id, quantity: 5 }),
  });

  // Seller updates priceUsd 100 -> 115 and stock 10 -> 2
  const updProd = await api(`/seller/products/${p1Id}`, {
    method: 'PATCH',
    token: seller1.token,
    body: JSON.stringify({ priceUsd: 115, stock: 2 }),
  });
  assert.equal(updProd.status, 200);

  const reconciled = await api<{
    items: Array<{ quantity: number; unitPriceUsd: number }>;
    notices: Array<{ type: string; previousPriceUsd?: number; newPriceUsd?: number; previousQuantity?: number; newQuantity?: number }>;
  }>('/cart', { token: custToken });
  assert.equal(reconciled.status, 200);
  assert.equal(reconciled.body.data?.items[0].quantity, 2);
  assert.equal(reconciled.body.data?.items[0].unitPriceUsd, 115);

  const stockNotice = reconciled.body.data?.notices.find((n) => n.type === 'stock_clamped');
  const priceNotice = reconciled.body.data?.notices.find((n) => n.type === 'price_changed');
  assert.ok(stockNotice);
  assert.equal(stockNotice.previousQuantity, 5);
  assert.equal(stockNotice.newQuantity, 2);
  assert.ok(priceNotice);
  assert.equal(priceNotice.previousPriceUsd, 100);
  assert.equal(priceNotice.newPriceUsd, 115);
  console.log('✓ 4. Cart reconciliation returned stock_clamped and price_changed notices');
}

run().catch((err) => {
  console.error('Task 6 backend test failed:', err);
  process.exit(1);
});
