import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api';
const ORIGIN = new URL(BASE_URL).origin;
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

// Minimal valid 1x1 PNG (67 bytes)
const VALID_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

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
      ...(rest.body && !(rest.body instanceof Uint8Array)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  const body = (await res.json()) as ApiEnvelope<T>;
  return { status: res.status, body };
}

async function registerAndApproveSeller(
  adminToken: string,
  label: string,
  ts: number
): Promise<{ token: string; userId: string }> {
  const reg = await api<{ user: { id: string }; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: `Media Seller ${label}`,
      email: `media-${label}-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(reg.status, 201);
  const token = reg.body.data!.token;
  const userId = reg.body.data!.user.id;

  const app = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token,
    body: JSON.stringify({
      storeName: `Studio ${label} ${ts}`,
      specialty: 'Acoustic & Desk Gear',
      location: 'Portland, OR',
    }),
  });
  assert.equal(app.status, 201);

  const approve = await api(`/admin/seller-applications/${app.body.data!._id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approve.status, 200);

  return { token, userId };
}

async function run(): Promise<void> {
  const ts = Date.now();

  // 1. Login Admin and create Customer, Pending Seller, Seller A, and Seller B
  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.data!.token;

  const customerReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Media Customer',
      email: `media-cust-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(customerReg.status, 201);
  const customerToken = customerReg.body.data!.token;

  const pendingReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Pending Seller',
      email: `media-pend-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(pendingReg.status, 201);
  const pendingToken = pendingReg.body.data!.token;
  await api('/seller/apply', {
    method: 'POST',
    token: pendingToken,
    body: JSON.stringify({
      storeName: `Pending Studio ${ts}`,
      specialty: 'Audio',
      location: 'Austin, TX',
    }),
  });

  const sellerA = await registerAndApproveSeller(adminToken, 'A', ts);
  const sellerB = await registerAndApproveSeller(adminToken, 'B', ts);

  // 2. Guest, Customer, and Pending Seller are rejected on seller endpoints & upload
  const guestList = await api('/seller/products');
  assert.equal(guestList.status, 401);

  const custUpload = await api('/seller/uploads/product-image', {
    method: 'POST',
    token: customerToken,
    headers: { 'Content-Type': 'image/png' },
    body: VALID_PNG_BYTES,
  });
  assert.equal(custUpload.status, 403);

  const pendCreate = await api('/seller/products', {
    method: 'POST',
    token: pendingToken,
    body: JSON.stringify({
      title: 'Unauthorized Pending Product',
      categorySlug: 'audio-studio',
      priceUsd: 99,
      stock: 5,
      visualTag: 'AUDIO',
    }),
  });
  assert.equal(pendCreate.status, 403);
  console.log('✓ 1. Guest, customer, and pending seller rejected on seller media & product APIs');

  // 3. Image upload validation: reject unsupported SVG, spoofed PNG, and >2MB payload
  const svgReject = await api('/seller/uploads/product-image', {
    method: 'POST',
    token: sellerA.token,
    headers: { 'Content-Type': 'image/svg+xml' },
    body: Buffer.from('<svg><script>alert(1)</script></svg>'),
  });
  assert.equal(svgReject.status, 415);

  const spoofReject = await api('/seller/uploads/product-image', {
    method: 'POST',
    token: sellerA.token,
    headers: { 'Content-Type': 'image/png' },
    body: Buffer.from('not-actually-a-png-file-payload'),
  });
  assert.equal(spoofReject.status, 400);
  assert.equal(spoofReject.body.error?.code, 'INVALID_IMAGE_FILE');

  const largeReject = await api('/seller/uploads/product-image', {
    method: 'POST',
    token: sellerA.token,
    headers: { 'Content-Type': 'image/png' },
    body: Buffer.alloc(2 * 1024 * 1024 + 64, 0),
  });
  assert.equal(largeReject.status, 413);
  console.log('✓ 2. Unsupported, spoofed, and oversized image uploads rejected securely');

  // 4. Approved seller uploads valid PNG and verifies it is served over HTTP
  const validUpload = await api<{ imageUrl: string; mimeType: string }>('/seller/uploads/product-image', {
    method: 'POST',
    token: sellerA.token,
    headers: { 'Content-Type': 'image/png' },
    body: VALID_PNG_BYTES,
  });
  assert.equal(validUpload.status, 201);
  const uploadedUrl = validUpload.body.data!.imageUrl;
  assert.ok(uploadedUrl.startsWith('/uploads/products/'));

  const fetchedImg = await fetch(`${ORIGIN}${uploadedUrl}`);
  assert.equal(fetchedImg.status, 200);
  assert.equal(fetchedImg.headers.get('content-type'), 'image/png');
  console.log('✓ 3. Approved seller uploaded valid PNG and verified static image delivery');

  // 5. Reject invalid price, stock, unsafe image URL, and protected fields (mass assignment)
  const badPrice = await api('/seller/products', {
    method: 'POST',
    token: sellerA.token,
    body: JSON.stringify({
      title: 'Bad Price Product',
      categorySlug: 'audio-studio',
      priceUsd: -10,
      stock: 5,
      visualTag: 'AUDIO',
    }),
  });
  assert.equal(badPrice.status, 400);

  const badUrl = await api('/seller/products', {
    method: 'POST',
    token: sellerA.token,
    body: JSON.stringify({
      title: 'Unsafe URL Product',
      categorySlug: 'audio-studio',
      priceUsd: 49,
      stock: 5,
      visualTag: 'AUDIO',
      imageUrl: 'javascript:alert(1)',
    }),
  });
  assert.equal(badUrl.status, 400);

  const massAssign = await api('/seller/products', {
    method: 'POST',
    token: sellerA.token,
    body: JSON.stringify({
      title: 'Protected Field Test',
      categorySlug: 'audio-studio',
      priceUsd: 49,
      stock: 5,
      visualTag: 'AUDIO',
      featured: true,
    }),
  });
  assert.equal(massAssign.status, 400);
  console.log('✓ 4. Invalid price, unsafe URL, and mass-assignment of protected fields rejected');

  // 6. Approved seller creates & edits own product with media
  const created = await api<{ _id: string; imageUrl?: string; galleryUrls: string[] }>(
    '/seller/products',
    {
      method: 'POST',
      token: sellerA.token,
      body: JSON.stringify({
        title: `Studio Acoustic Monitor ${ts}`,
        categorySlug: 'audio-studio',
        priceUsd: 199,
        stock: 12,
        visualKind: 'headphones',
        visualTag: 'AUDIO',
        imageUrl: uploadedUrl,
        galleryUrls: [uploadedUrl],
        description: 'Reference monitor with matte aluminum enclosure.',
        variants: ['Matte Black', 'Silver'],
        shippingNote: 'Ships in 2 business days',
        status: 'active',
      }),
    }
  );
  assert.equal(created.status, 201);
  assert.equal(created.body.data?.imageUrl, uploadedUrl);
  const productId = created.body.data!._id;

  const updated = await api<{
    priceUsd: number;
    stock: number;
    imageUrl?: string;
    status: string;
  }>(`/seller/products/${productId}`, {
    method: 'PATCH',
    token: sellerA.token,
    body: JSON.stringify({
      priceUsd: 179,
      stock: 8,
      imageUrl: '',
      status: 'draft',
    }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data?.priceUsd, 179);
  assert.equal(updated.body.data?.stock, 8);
  assert.equal(updated.body.data?.imageUrl, undefined);
  assert.equal(updated.body.data?.status, 'draft');
  console.log('✓ 5. Approved seller created and edited own product including image removal');

  // 7. Seller B cannot edit Seller A's product
  const crossSellerEdit = await api(`/seller/products/${productId}`, {
    method: 'PATCH',
    token: sellerB.token,
    body: JSON.stringify({ priceUsd: 1 }),
  });
  assert.equal(crossSellerEdit.status, 403);
  assert.equal(crossSellerEdit.body.error?.code, 'FORBIDDEN_OWNERSHIP');
  console.log('✓ 6. Cross-seller product edit blocked (403 FORBIDDEN_OWNERSHIP)');
}

run().catch((err) => {
  console.error('Seller media test failed:', err);
  process.exit(1);
});
