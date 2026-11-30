import assert from 'node:assert/strict';
import { io } from 'socket.io-client';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api';
const SOCKET_ORIGIN = new URL(BASE_URL).origin;
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

async function api<T = unknown>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<{ status: number; body: { success: boolean; data?: T; meta?: Record<string, unknown>; error?: { code: string; message: string } } }> {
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
  const body = (await res.json()) as {
    success: boolean;
    data?: T;
    meta?: Record<string, unknown>;
    error?: { code: string; message: string };
  };
  return { status: res.status, body };
}

async function run(): Promise<void> {
  const ts = Date.now();

  // 1. Unauthenticated socket rejected
  await new Promise<void>((resolve, reject) => {
    const unauthSocket = io(SOCKET_ORIGIN, {
      transports: ['websocket'],
      reconnection: false,
    });
    unauthSocket.on('connect', () => {
      unauthSocket.disconnect();
      reject(new Error('Unauthenticated socket should have been rejected'));
    });
    unauthSocket.on('connect_error', (err) => {
      assert.equal(err.message, 'UNAUTHORIZED');
      unauthSocket.disconnect();
      resolve();
    });
  });
  console.log('✓ 1. Unauthenticated socket rejected (UNAUTHORIZED)');

  // 2. Register Customer 1, Customer 2, Seller, and login Admin
  const cust1Reg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'RT Customer One',
      email: `rt-c1-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(cust1Reg.status, 201);
  const c1Token = cust1Reg.body.data!.token;
  const c1Id = cust1Reg.body.data!.user.id;

  const cust2Reg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'RT Customer Two',
      email: `rt-c2-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(cust2Reg.status, 201);
  const c2Token = cust2Reg.body.data!.token;

  const sellerReg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'RT Seller',
      email: `rt-s-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(sellerReg.status, 201);
  const sellerToken = sellerReg.body.data!.token;

  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  // 3. Connect Customer 1 and Customer 2 sockets & verify private room + cross-room denial
  const c1Socket = io(SOCKET_ORIGIN, {
    auth: { token: c1Token },
    transports: ['websocket'],
    reconnection: false,
  });
  const c2Socket = io(SOCKET_ORIGIN, {
    auth: { token: c2Token },
    transports: ['websocket'],
    reconnection: false,
  });

  await Promise.all([
    new Promise<void>((resolve) => {
      c1Socket.on('realtime:ready', (payload: { userId: string }) => {
        assert.equal(payload.userId, c1Id);
        resolve();
      });
    }),
    new Promise<void>((resolve) => {
      c2Socket.on('realtime:ready', () => resolve());
    }),
  ]);
  console.log('✓ 2. Authenticated private rooms joined');

  await new Promise<void>((resolve) => {
    c2Socket.emit('room:join', `user:${c1Id}`, (ack: { ok: boolean; code: string }) => {
      assert.equal(ack.ok, false);
      assert.equal(ack.code, 'FORBIDDEN_ROOM_ACCESS');
      resolve();
    });
  });
  console.log('✓ 3. Cross-user room join denied (FORBIDDEN_ROOM_ACCESS)');

  // 4. Seller applies, Admin approves, Seller creates product, Customer 1 places demo order
  const applyRes = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      storeName: `RT Studio ${ts}`,
      specialty: 'Audio',
      location: 'Berlin, DE',
    }),
  });
  assert.equal(applyRes.status, 201);

  const approveRes = await api(`/admin/seller-applications/${applyRes.body.data!._id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approveRes.status, 200);

  const prodRes = await api<{ _id: string; slug: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `RT Acoustic Monitor ${ts}`,
      categorySlug: 'audio-studio',
      priceUsd: 199,
      stock: 5,
      visualTag: 'AUDIO',
    }),
  });
  assert.equal(prodRes.status, 201);
  const productId = prodRes.body.data!._id;

  const cartRes = await api('/cart/items', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({ productId, quantity: 1 }),
  });
  assert.equal(cartRes.status, 200);

  const orderRes = await api<{ id: string; orderNumber: string }>('/orders/demo', {
    method: 'POST',
    token: c1Token,
    body: JSON.stringify({
      currency: 'USD',
      shippingAddress: {
        fullName: 'RT Customer One',
        email: `rt-c1-${ts}@nexcart.demo`,
        street: '100 Realtime Ave',
        city: 'Berlin',
        postalCode: '10115',
        country: 'Germany',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  // 5. Seller updates order line -> Customer 1 receives realtime notification, Customer 2 receives none
  let c2ReceivedCount = 0;
  c2Socket.on('notification:new', () => {
    c2ReceivedCount += 1;
  });

  const notifPromise = new Promise<{ id: string; title: string }>((resolve) => {
    c1Socket.on('notification:new', (payload: { id: string; title: string }) => {
      resolve(payload);
    });
  });

  const confirmRes = await api(`/seller/orders/${orderId}/items/${productId}/status`, {
    method: 'PATCH',
    token: sellerToken,
    body: JSON.stringify({ status: 'Confirmed' }),
  });
  assert.equal(confirmRes.status, 200);

  const liveNotif = await notifPromise;
  assert.ok(liveNotif.title.includes('Confirmed'));
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(c2ReceivedCount, 0);
  console.log('✓ 4. JRN-04 realtime delivery isolated to owning customer only');

  // 6. Cross-user notification mark-read denial + invalid transition denial
  const c2ReadAttempt = await api(`/notifications/${liveNotif.id}/read`, {
    method: 'PATCH',
    token: c2Token,
  });
  assert.equal(c2ReadAttempt.status, 404);

  const invalidTrans = await api(`/seller/orders/${orderId}/items/${productId}/status`, {
    method: 'PATCH',
    token: sellerToken,
    body: JSON.stringify({ status: 'Confirmed' }),
  });
  assert.equal(invalidTrans.status, 400);
  assert.equal(invalidTrans.body.error?.code, 'INVALID_STATUS_TRANSITION');
  console.log('✓ 5. Notification ownership and invalid transition checks passed');

  // 7. Disconnect Customer 1, emit Shipped, reconnect & recover missed events
  c1Socket.disconnect();
  const shipRes = await api(`/seller/orders/${orderId}/items/${productId}/status`, {
    method: 'PATCH',
    token: sellerToken,
    body: JSON.stringify({ status: 'Shipped' }),
  });
  assert.equal(shipRes.status, 200);

  const c1Reconnect = io(SOCKET_ORIGIN, {
    auth: { token: c1Token },
    transports: ['websocket'],
    reconnection: false,
  });
  await new Promise<void>((resolve) => {
    c1Reconnect.on('realtime:ready', () => resolve());
  });

  const missedFeed = await api<Array<{ id: string; title: string; read: boolean }>>(
    '/notifications?unread=true',
    { token: c1Token }
  );
  assert.equal(missedFeed.status, 200);
  assert.equal(missedFeed.body.data!.length, 2);
  assert.equal(missedFeed.body.meta?.unreadCount, 2);
  console.log('✓ 6. Reconnect recovered missed persisted notifications (2 unread)');

  // 8. Mark one read & read-all, archive temp product, close sockets
  const markOne = await api(`/notifications/${liveNotif.id}/read`, {
    method: 'PATCH',
    token: c1Token,
  });
  assert.equal(markOne.status, 200);
  assert.equal(markOne.body.meta?.unreadCount, 1);

  const markAll = await api('/notifications/read-all', {
    method: 'PATCH',
    token: c1Token,
  });
  assert.equal(markAll.status, 200);
  assert.equal(markAll.body.meta?.unreadCount, 0);

  await api(`/admin/products/${productId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'archived', reason: 'Realtime QA cleanup' }),
  });

  c1Reconnect.disconnect();
  c2Socket.disconnect();
  console.log('✓ 7. Notification mark-read, read-all, and cleanup complete');
}

run().catch((err) => {
  console.error('Realtime test failed:', err);
  process.exit(1);
});
