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

async function run(): Promise<void> {
  const ts = Date.now();

  // 1. Register a customer and place an order
  const custReg = await api<{ user: { id: string; email: string }; token: string }>(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Task7 Customer',
        email: `t7-cust-${ts}@nexcart.demo`,
        password: 'NexCartPass123!',
      }),
    }
  );
  assert.equal(custReg.status, 201);
  const custToken = custReg.body.data!.token;
  const custId = custReg.body.data!.user.id;
  const custEmail = custReg.body.data!.user.email;

  // Non-admin rejected from admin user & order endpoints
  const nonAdminUsers = await api('/admin/users', { token: custToken });
  assert.equal(nonAdminUsers.status, 403);
  const nonAdminOrders = await api('/admin/orders', { token: custToken });
  assert.equal(nonAdminOrders.status, 403);
  const guestUsers = await api('/admin/users');
  assert.equal(guestUsers.status, 401);
  console.log('✓ 1. Guest and non-admin rejected from admin user/order endpoints');

  // Place demo order as customer
  await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: 'studio-wireless-headphones', quantity: 1 }),
  });
  const orderRes = await api<{ id: string }>('/orders/demo', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({
      shippingAddress: {
        fullName: 'Task7 Customer',
        email: custEmail,
        street: '200 Market St',
        city: 'Austin',
        postalCode: '78701',
        country: 'USA',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  // 2. Login as Admin
  const adminLogin = await api<{ user: { id: string }; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;
  const adminId = adminLogin.body.data!.user.id;

  // 3. List users with pagination & search; verify no passwordHash/tokenVersion exposed
  const usersRes = await api<Array<Record<string, unknown>>>(
    `/admin/users?page=1&limit=5&q=${encodeURIComponent(custEmail)}`,
    { token: adminToken }
  );
  assert.equal(usersRes.status, 200);
  assert.equal(usersRes.body.data?.length, 1);
  const listedUser = usersRes.body.data![0];
  assert.equal(listedUser.email, custEmail);
  assert.equal(listedUser.isActive, true);
  assert.equal('passwordHash' in listedUser, false);
  assert.equal('tokenVersion' in listedUser, false);
  console.log('✓ 2. Admin user listing, search, pagination, and safe projection verified');

  // 4. Self-disable prevention & invalid ID/body
  const selfDisable = await api(`/admin/users/${adminId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(selfDisable.status, 400);
  assert.equal(selfDisable.body.error?.code, 'SELF_DISABLE_FORBIDDEN');

  const badUserId = await api('/admin/users/invalid!id/status', {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(badUserId.status, 400);

  // 5. Disable customer -> customer token invalidated; re-enable customer
  const disableRes = await api<{ isActive: boolean }>(`/admin/users/${custId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(disableRes.status, 200);
  assert.equal(disableRes.body.data?.isActive, false);

  const disabledMe = await api('/auth/me', { token: custToken });
  assert.equal(disabledMe.status, 401);

  const enableRes = await api<{ isActive: boolean }>(`/admin/users/${custId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(enableRes.status, 200);
  assert.equal(enableRes.body.data?.isActive, true);
  console.log('✓ 3. Admin user disable/re-enable and self-disable prevention verified');

  // 6. Admin order listing, pagination, status filter, and order detail
  const ordersRes = await api<Array<{ id: string; paymentMode: string }>>(
    '/admin/orders?page=1&limit=5&status=Placed',
    { token: adminToken }
  );
  assert.equal(ordersRes.status, 200);
  assert.ok((ordersRes.body.data?.length ?? 0) >= 1);
  assert.equal(ordersRes.body.data?.[0].paymentMode, 'DEMO_UNPAID');

  const orderDetailRes = await api<{
    id: string;
    customer: { email: string };
    items: Array<{ lineStatus: string }>;
  }>(`/admin/orders/${orderId}`, { token: adminToken });
  assert.equal(orderDetailRes.status, 200);
  assert.equal(orderDetailRes.body.data?.id, orderId);
  assert.equal(orderDetailRes.body.data?.customer.email, custEmail);
  assert.equal(orderDetailRes.body.data?.items[0].lineStatus, 'Placed');

  const badOrderId = await api('/admin/orders/invalid!id', { token: adminToken });
  assert.equal(badOrderId.status, 400);
  console.log('✓ 4. Admin order oversight listing, filtering, and detail verified');
}

run().catch((err) => {
  console.error('Task 7 admin test failed:', err);
  process.exit(1);
});
