import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api';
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

  // 1. Setup Admin, Approved Seller, Test Product, Customer A, Customer B
  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  const sellerReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Review Seller',
      email: `rev-seller-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(sellerReg.status, 201);
  const sellerToken = sellerReg.body.data!.token;

  const appRes = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      storeName: `Review Studio ${ts}`,
      specialty: 'Monitors',
      location: 'Portland, OR',
    }),
  });
  assert.equal(appRes.status, 201);

  const approveRes = await api(`/admin/seller-applications/${appRes.body.data!._id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approveRes.status, 200);

  const prodRes = await api<{ _id: string; slug: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `Review Test Monitor ${ts}`,
      categorySlug: 'audio-studio',
      priceUsd: 150,
      stock: 10,
      visualKind: 'headphones',
      visualTag: 'AUDIO',
      status: 'active',
    }),
  });
  assert.equal(prodRes.status, 201);
  const productId = prodRes.body.data!._id;
  const productSlug = prodRes.body.data!.slug;

  const custAReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Reviewer Alpha',
      email: `rev-a-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(custAReg.status, 201);
  const custAToken = custAReg.body.data!.token;

  const custBReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Reviewer Beta',
      email: `rev-b-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(custBReg.status, 201);
  const custBToken = custBReg.body.data!.token;

  // 2. Guest rejected
  const guestPost = await api(`/products/${productSlug}/reviews`, {
    method: 'POST',
    body: JSON.stringify({
      rating: 5,
      title: 'Guest attempt',
      comment: 'Guests should never be allowed to submit reviews.',
    }),
  });
  assert.equal(guestPost.status, 401);
  console.log('✓ 1. Guest review submission rejected (401 UNAUTHORIZED)');

  // 3. Customer without purchase rejected
  const eligNoOrder = await api<{ eligible: boolean; reason: string }>(
    `/products/${productSlug}/reviews/eligibility`,
    { token: custAToken }
  );
  assert.equal(eligNoOrder.status, 200);
  assert.equal(eligNoOrder.body.data?.eligible, false);
  assert.equal(eligNoOrder.body.data?.reason, 'NO_PURCHASE');

  const noPurchasePost = await api(`/products/${productSlug}/reviews`, {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({
      rating: 5,
      title: 'No purchase attempt',
      comment: 'Should fail because customer never ordered this product.',
    }),
  });
  assert.equal(noPurchasePost.status, 403);
  assert.equal(noPurchasePost.body.error?.code, 'REVIEW_ELIGIBILITY_REQUIRED');
  console.log('✓ 2. Customer without purchase rejected (403 REVIEW_ELIGIBILITY_REQUIRED)');

  // 4. Customer with Placed (undelivered) order rejected
  const cartAdd = await api('/cart/items', {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({ productId, quantity: 1 }),
  });
  assert.equal(cartAdd.status, 200);

  const orderRes = await api<{ id: string }>('/orders/demo', {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({
      shippingAddress: {
        fullName: 'Reviewer Alpha',
        email: `rev-a-${ts}@nexcart.demo`,
        street: '100 Main St',
        city: 'Portland',
        postalCode: '97201',
        country: 'USA',
      },
    }),
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.body.data!.id;

  const eligPlaced = await api<{ eligible: boolean; reason: string }>(
    `/products/${productSlug}/reviews/eligibility`,
    { token: custAToken }
  );
  assert.equal(eligPlaced.body.data?.eligible, false);
  assert.equal(eligPlaced.body.data?.reason, 'NOT_DELIVERED');

  const undeliveredPost = await api(`/products/${productSlug}/reviews`, {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({
      rating: 5,
      title: 'Undelivered attempt',
      comment: 'Should fail because order has not been delivered yet.',
    }),
  });
  assert.equal(undeliveredPost.status, 403);
  console.log('✓ 3. Undelivered order rejected (403 NOT_DELIVERED)');

  // 5. Seller advances order line to Delivered -> Customer becomes eligible
  for (const nextStatus of ['Confirmed', 'Shipped', 'Delivered'] as const) {
    const step = await api(`/seller/orders/${orderId}/items/${productId}/status`, {
      method: 'PATCH',
      token: sellerToken,
      body: JSON.stringify({ status: nextStatus }),
    });
    assert.equal(step.status, 200);
  }

  const eligDelivered = await api<{ eligible: boolean; reason: string }>(
    `/products/${productSlug}/reviews/eligibility`,
    { token: custAToken }
  );
  assert.equal(eligDelivered.body.data?.eligible, true);
  assert.equal(eligDelivered.body.data?.reason, 'ELIGIBLE');

  // 6. Invalid rating / short comment rejected
  const badRating = await api(`/products/${productSlug}/reviews`, {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({
      rating: 6,
      title: 'Too high',
      comment: 'Rating 6 must be rejected by Zod validation.',
    }),
  });
  assert.equal(badRating.status, 400);

  // 7. Submit valid review, verify aggregation, and prevent duplicate
  const createRev = await api<{ id: string; verifiedPurchase: boolean; rating: number }>(
    `/products/${productSlug}/reviews`,
    {
      method: 'POST',
      token: custAToken,
      body: JSON.stringify({
        rating: 5,
        title: 'Crisp studio acoustics',
        comment: 'Build quality and soundstage exceeded expectations in daily use.',
      }),
    }
  );
  assert.equal(createRev.status, 201);
  assert.equal(createRev.body.data?.verifiedPurchase, true);
  const reviewId = createRev.body.data!.id;

  const prodDetail = await api<{ rating: number; reviewCount: number }>(`/products/${productSlug}`);
  assert.equal(prodDetail.status, 200);
  assert.equal(prodDetail.body.data?.rating, 5);
  assert.equal(prodDetail.body.data?.reviewCount, 1);

  const dupRev = await api(`/products/${productSlug}/reviews`, {
    method: 'POST',
    token: custAToken,
    body: JSON.stringify({
      rating: 4,
      title: 'Duplicate attempt',
      comment: 'Second review for the same product must be rejected.',
    }),
  });
  assert.equal(dupRev.status, 409);
  assert.equal(dupRev.body.error?.code, 'REVIEW_ALREADY_EXISTS');
  console.log('✓ 4. Eligible review created, rating aggregated (5.0 / 1), duplicate rejected (409)');

  // 8. Cross-customer edit/delete blocked
  const crossEdit = await api(`/reviews/${reviewId}`, {
    method: 'PATCH',
    token: custBToken,
    body: JSON.stringify({ rating: 1 }),
  });
  assert.equal(crossEdit.status, 403);
  assert.equal(crossEdit.body.error?.code, 'FORBIDDEN_OWNERSHIP');
  console.log('✓ 5. Cross-customer review edit blocked (403 FORBIDDEN_OWNERSHIP)');

  // 9. Owner updates review, pagination verified, owner deletes review
  const editRev = await api<{ rating: number }>(`/reviews/${reviewId}`, {
    method: 'PATCH',
    token: custAToken,
    body: JSON.stringify({ rating: 4 }),
  });
  assert.equal(editRev.status, 200);
  assert.equal(editRev.body.meta?.averageRating, 4);

  const pageRes = await api<unknown[]>(`/products/${productSlug}/reviews?page=1&limit=1`);
  assert.equal(pageRes.status, 200);
  assert.equal(pageRes.body.data?.length, 1);
  assert.equal(pageRes.body.pagination?.total, 1);

  const delRev = await api(`/reviews/${reviewId}`, {
    method: 'DELETE',
    token: custAToken,
  });
  assert.equal(delRev.status, 200);
  assert.equal(delRev.body.meta?.reviewCount, 0);
  console.log('✓ 6. Review update, pagination, delete, and rating recalculation verified');
}

run().catch((err) => {
  console.error('Review test failed:', err);
  process.exit(1);
});
