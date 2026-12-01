import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_API_BASE_URL || 'http://localhost:5000/api/v1';
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo';
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'NexCartAdmin2026!';

interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string };
}

interface CategoryDto {
  id: string;
  _id: string;
  slug: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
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
  const createdCategoryIds: string[] = [];

  // 1. Admin login
  const adminLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200, 'Admin login must succeed');
  const adminToken = adminLogin.body.data!.token;

  // 2. Root category creation
  const rootRes = await api<CategoryDto>('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Root ${ts}`,
      slug: `t15-root-${ts}`,
      subtitle: 'Root test category',
      icon: 'tech',
      isActive: true,
    }),
  });
  assert.equal(rootRes.status, 201, 'Root category creation should return 201');
  const rootCat = rootRes.body.data!;
  assert.equal(rootCat.parentId, null, 'Root category must have parentId null');
  createdCategoryIds.push(rootCat.id);
  console.log('1. Root category creation: PASS');

  // 3. Child & grandchild category creation
  const childRes = await api<CategoryDto>('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Child ${ts}`,
      slug: `t15-child-${ts}`,
      parentId: rootCat.id,
      icon: 'tech',
      isActive: true,
    }),
  });
  assert.equal(childRes.status, 201, 'Child category creation should return 201');
  const childCat = childRes.body.data!;
  assert.equal(childCat.parentId, rootCat.id, 'Child must link to root parent');
  createdCategoryIds.push(childCat.id);

  const grandchildRes = await api<CategoryDto>('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Grandchild ${ts}`,
      slug: `t15-grandchild-${ts}`,
      parentId: childCat.id,
      icon: 'tech',
      isActive: true,
    }),
  });
  assert.equal(grandchildRes.status, 201, 'Grandchild category creation should return 201');
  const grandchildCat = grandchildRes.body.data!;
  createdCategoryIds.push(grandchildCat.id);
  console.log('2. Child and grandchild category creation: PASS');

  // 4. Parent validation (nonexistent & inactive parent)
  const badParentRes = await api('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Bad Parent ${ts}`,
      parentId: '000000000000000000000000',
    }),
  });
  assert.equal(badParentRes.status, 400, 'Nonexistent parent must be rejected with 400');

  const inactiveRootRes = await api<CategoryDto>('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Inactive Root ${ts}`,
      slug: `t15-inactive-${ts}`,
      isActive: false,
    }),
  });
  assert.equal(inactiveRootRes.status, 201);
  const inactiveRoot = inactiveRootRes.body.data!;
  createdCategoryIds.push(inactiveRoot.id);

  const childUnderInactiveRes = await api('/admin/categories', {
    method: 'POST',
    token: adminToken,
    body: JSON.stringify({
      name: `Task15 Child Inactive ${ts}`,
      parentId: inactiveRoot.id,
    }),
  });
  assert.equal(
    childUnderInactiveRes.status,
    400,
    'Linking child under inactive parent must be rejected'
  );
  console.log('3. Parent validation (nonexistent & inactive): PASS');

  // 5. Self-parent prevention
  const selfParentRes = await api(`/admin/categories/${rootCat.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ parentId: rootCat.id }),
  });
  assert.equal(selfParentRes.status, 400, 'Self-parent must be rejected');
  assert.equal(selfParentRes.body.error?.code, 'SELF_PARENT_CATEGORY');
  console.log('4. Self-parent prevention: PASS');

  // 6. Circular hierarchy prevention (root -> child -> grandchild; set root.parentId = grandchild)
  const circularRes = await api(`/admin/categories/${rootCat.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ parentId: grandchildCat.id }),
  });
  assert.equal(circularRes.status, 400, 'Circular hierarchy must be rejected');
  assert.equal(circularRes.body.error?.code, 'CIRCULAR_CATEGORY_HIERARCHY');
  console.log('5. Circular hierarchy prevention: PASS');

  // 7. Parent reassignment (move grandchild directly under root, then back under child)
  const reassignRes = await api<CategoryDto>(`/admin/categories/${grandchildCat.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ parentId: rootCat.id }),
  });
  assert.equal(reassignRes.status, 200);
  assert.equal(reassignRes.body.data?.parentId, rootCat.id);

  const restoreRes = await api<CategoryDto>(`/admin/categories/${grandchildCat.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ parentId: childCat.id }),
  });
  assert.equal(restoreRes.status, 200);
  assert.equal(restoreRes.body.data?.parentId, childCat.id);
  console.log('6. Parent reassignment: PASS');

  // 8. Public GET /categories API compatibility
  const publicCatsRes = await api<CategoryDto[]>('/categories');
  assert.equal(publicCatsRes.status, 200);
  assert.ok(Array.isArray(publicCatsRes.body.data));
  assert.equal(typeof publicCatsRes.body.meta?.total, 'number');
  const foundChild = publicCatsRes.body.data!.find((c) => c.id === childCat.id);
  assert.ok(foundChild, 'Active child category must appear in public /categories');
  assert.equal(foundChild!.parentId, rootCat.id);
  console.log('7. Public /categories API compatibility: PASS');

  // 9. Product filtering by parent and child categories (and no duplicate products)
  const sellerReg = await api<{ token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Task15 Seller',
      email: `t15-seller-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(sellerReg.status, 201);
  let sellerToken = sellerReg.body.data!.token;

  const applyRes = await api<{ _id: string }>('/seller/apply', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      storeName: `Task15 Studio ${ts}`,
      specialty: 'Hierarchy Test',
      location: 'Austin, US',
    }),
  });
  assert.equal(applyRes.status, 201);

  const approveRes = await api(`/admin/seller-applications/${applyRes.body.data!._id}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: JSON.stringify({ status: 'approved' }),
  });
  assert.equal(approveRes.status, 200);

  const sellerLogin = await api<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: `t15-seller-${ts}@nexcart.demo`,
      password: 'NexCartPass123!',
    }),
  });
  assert.equal(sellerLogin.status, 200);
  sellerToken = sellerLogin.body.data!.token;

  const prodRoot = await api<{ _id: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `Task15 Root Item ${ts}`,
      categorySlug: rootCat.slug,
      priceUsd: 40,
      stock: 5,
      visualKind: 'lamp',
      visualTag: 'TECH',
      status: 'active',
    }),
  });
  assert.equal(prodRoot.status, 201);
  const prodRootId = prodRoot.body.data!._id;

  const prodChild = await api<{ _id: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `Task15 Child Item ${ts}`,
      categorySlug: childCat.slug,
      priceUsd: 55,
      stock: 5,
      visualKind: 'lamp',
      visualTag: 'TECH',
      status: 'active',
    }),
  });
  assert.equal(prodChild.status, 201);
  const prodChildId = prodChild.body.data!._id;

  const prodGrandchild = await api<{ _id: string }>('/seller/products', {
    method: 'POST',
    token: sellerToken,
    body: JSON.stringify({
      title: `Task15 Grandchild Item ${ts}`,
      categorySlug: grandchildCat.slug,
      priceUsd: 70,
      stock: 5,
      visualKind: 'lamp',
      visualTag: 'TECH',
      status: 'active',
    }),
  });
  assert.equal(prodGrandchild.status, 201);
  const prodGrandchildId = prodGrandchild.body.data!._id;

  const filterByRoot = await api<Array<{ _id: string }>>(
    `/products?category=${encodeURIComponent(rootCat.slug)}&limit=20`
  );
  assert.equal(filterByRoot.status, 200);
  const rootResultIds = filterByRoot.body.data!.map((p) => p._id);
  assert.equal(
    new Set(rootResultIds).size,
    rootResultIds.length,
    'Parent category filter must not return duplicate products'
  );
  assert.ok(rootResultIds.includes(prodRootId));
  assert.ok(rootResultIds.includes(prodChildId));
  assert.ok(rootResultIds.includes(prodGrandchildId));

  const filterByChild = await api<Array<{ _id: string }>>(
    `/products?category=${encodeURIComponent(childCat.slug)}&limit=20`
  );
  assert.equal(filterByChild.status, 200);
  const childResultIds = filterByChild.body.data!.map((p) => p._id);
  assert.ok(!childResultIds.includes(prodRootId), 'Child filter must not include root-only product');
  assert.ok(childResultIds.includes(prodChildId));
  assert.ok(childResultIds.includes(prodGrandchildId));
  console.log('8. Product filtering by parent and child categories: PASS');

  // 10. Deletion constraints
  const deleteParentWithChild = await api(`/admin/categories/${rootCat.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteParentWithChild.status, 409, 'Deleting parent with children must fail with 409');
  assert.equal(deleteParentWithChild.body.error?.code, 'CATEGORY_HAS_CHILDREN');

  const deleteLeafWithProduct = await api(`/admin/categories/${grandchildCat.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(
    deleteLeafWithProduct.status,
    409,
    'Deleting category with linked products must fail with 409'
  );
  assert.equal(deleteLeafWithProduct.body.error?.code, 'CATEGORY_HAS_PRODUCTS');

  // Delete unused inactive root category cleanly
  const deleteUnused = await api(`/admin/categories/${inactiveRoot.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteUnused.status, 200, 'Deleting unreferenced leaf category should succeed');
  console.log('9. Category deletion constraints: PASS');

  // Cleanup: reassign test products to 'electronics-tech' or archive/delete, then delete test categories
  for (const pid of [prodRootId, prodChildId, prodGrandchildId]) {
    await api(`/seller/products/${pid}`, {
      method: 'PATCH',
      token: sellerToken,
      body: JSON.stringify({ categorySlug: 'electronics-tech', status: 'archived' }),
    });
  }
  await api(`/admin/categories/${grandchildCat.id}`, { method: 'DELETE', token: adminToken });
  await api(`/admin/categories/${childCat.id}`, { method: 'DELETE', token: adminToken });
  await api(`/admin/categories/${rootCat.id}`, { method: 'DELETE', token: adminToken });

  console.log('ALL TASK 15 CATEGORY HIERARCHY TESTS PASSED (9/9)');
}

run().catch((err) => {
  console.error('Task 15 test failed:', err);
  process.exit(1);
});
