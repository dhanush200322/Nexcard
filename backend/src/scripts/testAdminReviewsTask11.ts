import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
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

  // 1. Register seller & customer, plus admin login
  const sellerReg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Task11 Seller',
      email: `t11-seller-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(sellerReg.status, 201);
  let sellerToken = sellerReg.body.data!.token;
  const sellerEmail = `t11-seller-${ts}@nexcart.demo`;

  const custReg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Task11 Reviewer',
      email: `t11-cust-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(custReg.status, 201);
  const custToken = custReg.body.data!.token;

  const adminLogin = await api<{ user: { role: string }; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  // Non-admin and guest denied
  const guestDenied = await api('/admin/reviews');
  assert.equal(guestDenied.status, 401);
  const custDeniedList = await api('/admin/reviews', { token: custToken });
  assert.equal(custDeniedList.status, 403);
  const custDeniedPatch = await api('/admin/reviews/000000000000000000000000/status', {
    method: 'PATCH',
    token: custToken,
    body: JSON.stringify({ status: 'hidden' }),
  });
  assert.equal(custDeniedPatch.status, 403);
  console.log('✓ 1. Guest and non-admin rejected from review moderation endpoints');

  // 2. Seller applies -> Admin approves -> Seller creates isolated product
  const applyRes = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      storeName: `Audit Atelier ${ts}`,
      specialty: 'Desk Gear',
      location: 'Oslo',
    }),
  });
  assert.equal(applyRes.status, 201);
  const appId = applyRes.body.data!._id;

  const approveRes = await api(`/admin/seller-applications/${appId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approveRes.status, 200);

  // Re-login seller to pick up approved role token
  const sellerLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: sellerEmail, password: 'NexCartPass123!' }),
  });
  assert.equal(sellerLogin.status, 200);
  sellerToken = sellerLogin.body.data!.token;

  const prodRes = await api<{ _id: string; slug: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `Task 11 Precision Lamp ${ts}`,
      categorySlug: 'home-living',
      priceUsd: 95,
      stock: 10,
      visualKind: 'lamp',
      visualTag: 'LAMP',
      status: 'active',
    }),
  });
  assert.equal(prodRes.status, 201);
  const productId = prodRes.body.data!._id;
  const productSlug = prodRes.body.data!.slug;

  // 3. Customer purchases & Seller delivers -> Customer submits 4-star review
  const addCart = await api('/cart/items', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({ productId, quantity: 1 }),
  });
  assert.equal(addCart.status, 200);

  const orderRes = await api<{ id: string }>('/orders/demo', {
    method: 'POST',
    token: custToken,
    body: JSON.stringify({
      currency: 'USD',
      shippingAddress: {
        fullName: 'Task11 Reviewer',
        email: `t11-cust-${ts}@nexcart.demo`,
        street: '10 Harbor Way',
        city: 'Oslo',
        postalCode: '0150',
        country: 'Norway',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  for (const status of ['Confirmed', 'Shipped', 'Delivered'] as const) {
    const step = await api(`/seller/orders/${orderId}/items/${productId}/status`, {
      method: 'PATCH',
      token: sellerToken,
      body: JSON.stringify({ status }),
    });
    assert.equal(step.status, 200);
  }

  const reviewCreate = await api<{ id: string; rating: number }>(
    `/products/${productId}/reviews`,
    {
      method: 'POST',
      token: custToken,
      body: JSON.stringify({
        rating: 4,
        title: 'Solid anodized finish',
        comment: 'Consistent warm light output and heavy weighted base.',
      }),
    }
  );
  assert.equal(reviewCreate.status, 201);
  const reviewId = reviewCreate.body.data!.id;
  console.log('✓ 2. Delivered verified purchase and 4-star review created');

  // 4. Admin lists reviews & verifies no customer PII is exposed
  const listRes = await api<
    Array<{
      id: string;
      status: string;
      rating: number;
      authorName: string;
      product: { id: string; slug: string; rating: number; reviewCount: number };
      email?: string;
      userId?: string;
    }>
  >('/admin/reviews?page=1&limit=10&status=published&rating=4', {
    token: adminToken,
  });
  assert.equal(listRes.status, 200);
  const listed = listRes.body.data!.find((r) => r.id === reviewId);
  assert.ok(listed);
  assert.equal(listed.status, 'published');
  assert.equal(listed.rating, 4);
  assert.equal(listed.email, undefined);
  assert.equal(listed.userId, undefined);
  console.log('✓ 3. Admin review listing, filtering, and PII exclusion verified');

  // 5. Validation & missing review handling
  const invalidStatus = await api(`/admin/reviews/${reviewId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'removed' }),
  });
  assert.equal(invalidStatus.status, 400);
  assert.equal(invalidStatus.body.error?.code, 'VALIDATION_ERROR');

  const missingReview = await api('/admin/reviews/000000000000000000000000/status', {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'hidden' }),
  });
  assert.equal(missingReview.status, 404);
  assert.equal(missingReview.body.error?.code, 'REVIEW_NOT_FOUND');
  console.log('✓ 4. Invalid status validation and missing review 404 verified');

  // 6. Hide review -> verify public reviews excluded & product rating recalculated to 0 / 0
  const hideRes = await api<{ id: string; status: string }>(
    `/admin/reviews/${reviewId}/status`,
    {
      method: 'PATCH',
      token: adminToken,
      body: JSON.stringify({
        status: 'hidden',
        reason: 'Pending spam verification check',
      }),
    }
  );
  assert.equal(hideRes.status, 200);
  assert.equal(hideRes.body.data!.status, 'hidden');
  assert.equal(hideRes.body.meta?.averageRating, 0);
  assert.equal(hideRes.body.meta?.reviewCount, 0);

  const publicAfterHide = await api<Array<{ id: string }>>(`/products/${productSlug}/reviews`);
  assert.equal(publicAfterHide.status, 200);
  assert.equal(publicAfterHide.body.data!.length, 0);

  const prodAfterHide = await api<{ rating: number; reviewCount: number }>(
    `/products/${productSlug}`
  );
  assert.equal(prodAfterHide.status, 200);
  assert.equal(prodAfterHide.body.data!.rating, 0);
  assert.equal(prodAfterHide.body.data!.reviewCount, 0);
  console.log('✓ 5. Hiding review excludes it from public list and resets rating to 0 / 0');

  // 7. Re-publish review -> verify rating restores to 4 / 1 & repeated request is idempotent
  const publishRes = await api<{ id: string; status: string }>(
    `/admin/reviews/${reviewId}/status`,
    {
      method: 'PATCH',
      token: adminToken,
      body: JSON.stringify({
        status: 'published',
        reason: 'Verified legitimate buyer review',
      }),
    }
  );
  assert.equal(publishRes.status, 200);
  assert.equal(publishRes.body.data!.status, 'published');
  assert.equal(publishRes.body.meta?.averageRating, 4);
  assert.equal(publishRes.body.meta?.reviewCount, 1);

  const repeatPublish = await api<{ id: string; status: string }>(
    `/admin/reviews/${reviewId}/status`,
    {
      method: 'PATCH',
      token: adminToken,
      body: JSON.stringify({ status: 'published' }),
    }
  );
  assert.equal(repeatPublish.status, 200);
  assert.equal(repeatPublish.body.meta?.unchanged, true);
  assert.equal(repeatPublish.body.meta?.averageRating, 4);

  const prodAfterPublish = await api<{ rating: number; reviewCount: number }>(
    `/products/${productSlug}`
  );
  assert.equal(prodAfterPublish.body.data!.rating, 4);
  assert.equal(prodAfterPublish.body.data!.reviewCount, 1);
  console.log('✓ 6. Publishing review restores rating (4 / 1) and repeated requests are safe');

  // 8. Audit log entries verified
  const auditRes = await api<
    Array<{
      action: string;
      entityType: string;
      entityId: string;
      metadata: Record<string, unknown>;
    }>
  >('/admin/audit-logs?limit=15', { token: adminToken });
  assert.equal(auditRes.status, 200);
  const modLogs = auditRes.body.data!.filter(
    (log) =>
      log.action === 'ADMIN_REVIEW_MODERATED' &&
      log.entityType === 'Review' &&
      log.entityId === reviewId
  );
  assert.equal(modLogs.length, 2); // Only 2 transitions (hidden, published), not the repeated unchanged call
  assert.equal(modLogs[0].metadata.newStatus, 'published');
  assert.equal(modLogs[0].metadata.productId, productId);
  console.log('✓ 7. Audit logs verified for ADMIN_REVIEW_MODERATED transitions');

  // Clean up temporary test review and archive temporary test product
  await api(`/reviews/${reviewId}`, {
    method: 'DELETE',
    token: custToken,
  });
  await api(`/seller/products/${productId}`, {
    method: 'PATCH',
    token: sellerToken,
    body: JSON.stringify({ status: 'archived' }),
  });
}

run().catch((err) => {
  console.error('Task 11 admin review moderation test failed:', err);
  process.exit(1);
});
