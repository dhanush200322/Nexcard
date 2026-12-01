import assert from 'node:assert/strict';
import { maskEmail, redactSensitiveObject, redactSensitiveText } from '../utils/privacy.js';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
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
  // 1. PII redaction unit checks
  const redactedText = redactSensitiveText(
    'Failed for user@example.com with Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig and mongodb+srv://user:pass@cluster.mongodb.net/db'
  );
  assert.ok(!redactedText.includes('user@example.com'), 'Email must be redacted from logs');
  assert.ok(!redactedText.includes('eyJhbGciOiJIUzI1NiJ9'), 'JWT must be redacted from logs');
  assert.ok(!redactedText.includes('user:pass@'), 'Mongo URI must be redacted from logs');

  const redactedObj = redactSensitiveObject({
    password: 'SecretPassword123',
    token: 'abc-token',
    street: '123 Private St',
    nested: { email: 'alice@example.com', safeCount: 2 },
  }) as { password: string; token: string; street: string; nested: { email: string; safeCount: number } };
  assert.equal(redactedObj.password, '[REDACTED]');
  assert.equal(redactedObj.token, '[REDACTED]');
  assert.equal(redactedObj.street, '[REDACTED]');
  assert.equal(redactedObj.nested.email, '[REDACTED_EMAIL]');
  assert.equal(redactedObj.nested.safeCount, 2);
  assert.equal(maskEmail('alice@nexcart.demo'), 'a***@nexcart.demo');
  console.log('1. PII redaction unit checks: PASS');

  // 2. Unauthenticated DELETE /auth/me rejected (401)
  const unauthDel = await api('/auth/me', {
    method: 'DELETE',
    body: JSON.stringify({ password: 'any', confirmPhrase: 'DELETE' }),
  });
  assert.equal(unauthDel.status, 401);
  console.log('2. Unauthenticated account deletion rejected (401): PASS');

  // 3. Admin self-delete blocked (400 ADMIN_SELF_DELETE_FORBIDDEN)
  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  const adminSelfDel = await api('/auth/me', {
    method: 'DELETE',
    token: adminToken,
    body: JSON.stringify({ password: ADMIN_PASSWORD, confirmPhrase: 'DELETE' }),
  });
  assert.equal(adminSelfDel.status, 400);
  assert.equal(adminSelfDel.body.error?.code, 'ADMIN_SELF_DELETE_FORBIDDEN');
  console.log('3. Admin self-deletion blocked (400): PASS');

  // 4. Register customer, add cart + wishlist + place demo order
  const ts = Date.now();
  const custEmail = `t17-privacy-${ts}@nexcart.demo`;
  const custPass = 'NexCartPass123!';
  const regRes = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Privacy Test Customer',
      email: custEmail,
      password: custPass,
    }),
  });
  assert.equal(regRes.status, 201);
  const custId = regRes.body.data!.user.id;
  const custToken = regRes.body.data!.token;

  // Ordinary customer cannot access admin audit logs
  const custAuditRes = await api('/admin/audit-logs', { token: custToken });
  assert.equal(custAuditRes.status, 403);
  console.log('4. Ordinary user blocked from audit logs (403): PASS');

  // Save wishlist & place demo order
  const productsRes = await api<Array<{ _id: string; slug: string }>>('/products?limit=1');
  assert.equal(productsRes.status, 200);
  const sampleProduct = productsRes.body.data![0];

  const wishRes = await api('/wishlist', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: sampleProduct._id }),
  });
  assert.ok(wishRes.status === 200 || wishRes.status === 201);

  const cartRes = await api('/cart', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId: sampleProduct._id, quantity: 1 }),
  });
  assert.equal(cartRes.status, 200);

  const orderRes = await api<{ id: string; orderNumber: string }>('/orders/demo', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({
      currency: 'USD',
      shippingAddress: {
        fullName: 'Privacy Test Customer',
        email: custEmail,
        street: '742 Evergreen Terrace',
        city: 'Austin',
        postalCode: '78701',
        country: 'US',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  // 5. Wrong confirmPhrase & wrong password rejected
  const badPhrase = await api('/auth/me', {
    method: 'DELETE',
    token: custToken,
    body: JSON.stringify({ password: custPass, confirmPhrase: 'WRONG' }),
  });
  assert.equal(badPhrase.status, 400);

  const badPass = await api('/auth/me', {
    method: 'DELETE',
    token: custToken,
    body: JSON.stringify({ password: 'WrongPassword!', confirmPhrase: 'DELETE' }),
  });
  assert.equal(badPass.status, 401);
  console.log('5. Confirmation phrase and password checks enforced: PASS');

  // 6. Delete own account -> succeeds, preserves anonymized order, invalidates session
  const delRes = await api<{
    deleted: boolean;
    anonymized: boolean;
    ordersPreservedCount: number;
  }>('/auth/me', {
    method: 'DELETE',
    token: custToken,
    body: JSON.stringify({ password: custPass, confirmPhrase: 'DELETE' }),
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.body.data?.deleted, true);
  assert.equal(delRes.body.data?.anonymized, true);
  assert.equal(delRes.body.data?.ordersPreservedCount, 1);

  const meAfterDel = await api('/auth/me', { token: custToken });
  assert.equal(meAfterDel.status, 401, 'Old JWT must be rejected immediately after account deletion');

  const loginAfterDel = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: custEmail, password: custPass }),
  });
  assert.equal(loginAfterDel.status, 401, 'Deleted account must not be able to sign in');
  console.log('6. Account deletion & session invalidation verified: PASS');

  // 7. Admin order oversight still has preserved order with anonymized customer PII
  const adminOrderRes = await api<{
    id: string;
    customer: { id: string; name: string; email: string };
    shippingDestination: { fullName?: string; city: string; country: string };
  }>(`/admin/orders/${orderId}`, { token: adminToken });
  assert.equal(adminOrderRes.status, 200);
  assert.equal(adminOrderRes.body.data?.customer.name, 'Deleted User');
  assert.equal(adminOrderRes.body.data?.shippingDestination.fullName, 'Deleted Customer');
  assert.equal(adminOrderRes.body.data?.shippingDestination.city, 'Austin');
  assert.ok(
    !adminOrderRes.body.data?.customer.email.includes(custEmail),
    'Original customer email must be anonymized on preserved order'
  );
  console.log('7. Order history preservation & PII anonymization verified: PASS');

  // 8. Audit log recorded ACCOUNT_DELETED without leaking raw email
  const auditRes = await api<
    Array<{
      action: string;
      entityId: string;
      actorEmail: string;
      metadata?: Record<string, unknown>;
    }>
  >('/admin/audit-logs?limit=10', { token: adminToken });
  assert.equal(auditRes.status, 200);
  const delAudit = auditRes.body.data!.find(
    (entry) => entry.action === 'ACCOUNT_DELETED' && entry.entityId === custId
  );
  assert.ok(delAudit, 'ACCOUNT_DELETED audit log must exist');
  assert.equal(delAudit!.actorEmail, '[redacted]');
  assert.equal(delAudit!.metadata?.ordersPreservedCount, 1);
  console.log('8. ACCOUNT_DELETED audit trail verified: PASS');

  console.log('ALL TASK 17 PRIVACY & LIFECYCLE TESTS PASSED (8/8)');
}

run().catch((err) => {
  console.error('Task 17 privacy test failed:', err);
  process.exit(1);
});
