# NexCart Backend API Reference (MVP v1.3)

## Base URL & Versioning

- **Canonical Versioned Base**: `http://localhost:5000/api/v1`
- **Legacy / Alias Base**: `http://localhost:5000/api` (all routers are mounted identically on `/api` and `/api/v1` in `backend/src/app.ts`)
- **Static Product Uploads**: `http://localhost:5000/uploads/products/<filename>`

---

## Authentication, Roles & Headers

- **Authentication Header**: `Authorization: Bearer <jwt_token>`
  - Tokens are signed with `JWT_SECRET` and include `sub` (user ID), `role`, and `tokenVersion`.
  - Sessions are invalidated immediately (`401 UNAUTHORIZED`) when `tokenVersion` increments (on `logout`, `reset-password`, or admin disabling a user).
- **Content-Type**: `application/json` (for JSON payloads, max `100kb`) or `image/jpeg` / `image/png` / `image/webp` (raw binary for product image upload, max `2 MB`).
- **Optional Idempotency Header**: `Idempotency-Key: <string>` (supported on `POST /orders/demo` and `POST /cart/merge`; can also be sent as `idempotencyKey` in the JSON body).
- **Access Levels**:
  - `Public / Guest`: No token required.
  - `Auth`: Any active authenticated user (`customer`, `seller_pending`, `seller_approved`, `admin`).
  - `Approved Seller`: Requires `requireAuth` + `requireApprovedSeller` (`SellerProfile.status === "approved"` and `role === "seller_approved"`).
  - `Admin`: Requires `requireAuth` + `requireRole("admin")`.

---

## Standard Response & Error Envelopes

### Success Response
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 42,
    "totalPages": 5,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "email", "message": "Enter a valid email address" }]
  }
}
```

### Rate-Limit Headers (`429 TOO_MANY_REQUESTS`)
Rate-limited endpoints return `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` (seconds) when exceeded. Currently backed by `InMemoryRateLimitStore` (process-local; structured with `RateLimitStore` for future Redis/shared store support).

---

## 1. Health

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Liveness check (`200` when DB connected and not shutting down, `503` otherwise; omits internal DB name). |
| `GET` | `/api/v1/ready` | Public | Readiness probe (`200` when ready to accept traffic, `503` when DB unavailable or shutting down). |

---

## 2. Authentication & Password Reset

| Method | Path | Access | Rate Limit (15m) | Description |
|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | 45 / IP | Register customer account (`role` always defaults to `"customer"`). Body: `{ name (2..80), email, password (8..128) }`. Returns `201` `{ user, token }`. |
| `POST` | `/api/v1/auth/login` | Public | 40 / IP | Authenticate active user. Body: `{ email, password }`. Returns `200` `{ user, token }` or `401 INVALID_CREDENTIALS`. |
| `POST` | `/api/v1/auth/forgot-password` | Public | 5 / IP | Body: `{ email }`. Generates 256-bit reset token, stores SHA-256 hash + short expiry (`PASSWORD_RESET_EXPIRES_MINUTES`). Always returns `200` generic message without revealing account existence. *(Email delivery requires configured SMTP transport.)* |
| `POST` | `/api/v1/auth/reset-password` | Public | 10 / IP | Body: `{ token (32..256), password (8..128) }`. Validates token hash & expiry atomically, clears token, updates password, and increments `tokenVersion` to invalidate existing sessions. Returns `400 INVALID_RESET_TOKEN` if invalid/expired/reused. |
| `POST` | `/api/v1/auth/logout` | Public/Auth | — | If valid Bearer token is present, increments `tokenVersion` to invalidate session; returns `200`. |
| `GET` | `/api/v1/auth/me` | Auth | — | Returns current authenticated `{ user }`. |

---

## 3. Categories & Products

| Method | Path | Access | Query / Params | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/categories` | Public | `?verified=true\|false` | Lists active categories sorted by name, including `parentId` (`string \| null`) for parent-child hierarchy. |
| `GET` | `/api/v1/products` | Public | `?q=&category=&seller=&minPrice=&maxPrice=&stock=all\|in_stock\|low_stock\|out_of_stock&featured=true\|false&sort=featured\|price_asc\|price_desc\|rating_desc\|newest&page=1&limit=6` (`limit` 1..50) | Server-filtered, sorted, paginated listing of `status: "active"` products. Filtering by a parent `category` slug includes active descendant categories without duplicate products. Rejects `minPrice > maxPrice` with `400 INVALID_PRICE_RANGE`. |
| `GET` | `/api/v1/products/:id` | Public | `:id` (ObjectId or slug) | Returns active product detail (`404 PRODUCT_NOT_FOUND` if missing/inactive, `400 INVALID_ID` if malformed). |

---

## 4. Cart & Guest-Cart Merge

All `/cart` endpoints require `requireAuth` and scope strictly to `req.user.id`. Prices, titles, and stock limits are always resolved from MongoDB `Product` records.

| Method | Path | Access | Body / Params | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/cart` | Auth | — | Returns `{ items, itemCount, subtotalUsd, notices }`. Runs `reconcileCart` to clamp/remove unavailable items and flag price changes. |
| `POST` | `/api/v1/cart` | Auth | `{ productId, quantity (1..99, default 1), variant? }` | Alias for `POST /api/v1/cart/items`. |
| `POST` | `/api/v1/cart/items` | Auth | `{ productId, quantity (1..99, default 1), variant? }` | Adds item or increments quantity up to live `stock`. |
| `POST` | `/api/v1/cart/merge` | Auth | `{ items: [{ productId, quantity (1..99), variant? }] (1..50), idempotencyKey? (8..120) }` | Merges guest cart items into authenticated cart. Replays idempotently if `idempotencyKey` matches `cart.lastMergeKey` (`meta.idempotentReplay: true`). Excludes invalid/inactive/out-of-stock/invalid-variant items (`removed_unavailable` notice) and clamps combined quantities to `min(99, stock)` (`stock_clamped` notice). |
| `PATCH` | `/api/v1/cart/items/:productId` | Auth | Body: `{ quantity (0..99), variant? }` | Updates item quantity (`0` removes item) and reconciles cart. |
| `DELETE` | `/api/v1/cart/items/:productId` | Auth | Query: `?variant=` | Removes matching product (and optional variant) from cart. |
| `DELETE` | `/api/v1/cart` | Auth | — | Empties the authenticated user's cart. |

---

## 5. Demo Orders

All `/orders` endpoints require `requireAuth` and scope strictly to the owning customer (`userId`). Live payment processing is disabled (`paymentMode: "DEMO_UNPAID"`).

| Method | Path | Access | Rate Limit / Params | Description |
|---|---|---|---|---|
| `POST` | `/api/v1/orders/demo` | Auth | 30 / 15m (user/IP) | Body: `{ currency ("USD"\|"EUR"\|"GBP"), idempotencyKey?, shippingAddress: { fullName, email, street, city, postalCode, country } }`. Replays existing order (`200`, `meta.idempotentReplay: true`) on duplicate `idempotencyKey`. Computes server totals, snapshots line items, clears cart, returns `201`. |
| `GET` | `/api/v1/orders` | Auth | `?page=1&limit=10` (`limit` 1..50) | Paginated list of the customer's own orders (`Order` snapshots + `lineStatus`). |
| `GET` | `/api/v1/orders/:id` | Auth | `:id` (ObjectId) | Returns customer's own order detail (`404 ORDER_NOT_FOUND` if missing or owned by another user). |

---

## 6. Wishlist

All `/wishlist` endpoints require `requireAuth` and scope to `req.user.id`.

| Method | Path | Access | Params / Body | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/wishlist` | Auth | `?page=&limit=` (`limit` 1..50) | Lists saved products for the authenticated customer. |
| `POST` | `/api/v1/wishlist` | Auth | `{ productId }` | Saves active product idempotently (`201` on create, `200` with `alreadySaved: true` if already saved). |
| `GET` | `/api/v1/wishlist/check/:productId` | Auth | `:productId` | Returns saved status for a product. |
| `DELETE` | `/api/v1/wishlist/:productId` | Auth | `:productId` | Removes product from customer's wishlist. |

---

## 7. Verified-Purchase Reviews & Ratings

| Method | Path | Access | Params / Body | Description |
|---|---|---|---|---|
| `GET` | `/api/v1/products/:productId/reviews` | Public | `?page=&limit=` (`limit` 1..50) | Paginated listing of `status: "published"` reviews for an active product. |
| `GET` | `/api/v1/products/:productId/reviews/eligibility` | Auth | `:productId` | Checks whether customer has a `Delivered` order line for the product and has not already reviewed it (`ELIGIBLE`, `ALREADY_REVIEWED`, `NOT_DELIVERED`, `NO_PURCHASE`). |
| `POST` | `/api/v1/products/:productId/reviews` | Auth | `{ rating (1..5), title (3..120), comment (10..1200) }` | Creates verified-purchase review (`403 REVIEW_ELIGIBILITY_REQUIRED` / `NOT_DELIVERED`, `409` on duplicate), recalculates product rating/count. |
| `PATCH` | `/api/v1/reviews/:reviewId` | Auth (Owner) | `{ rating?, title?, comment? }` | Updates own review (`403 FORBIDDEN_OWNERSHIP` for other users) and recalculates product rating. |
| `DELETE` | `/api/v1/reviews/:reviewId` | Auth (Owner) | `:reviewId` | Deletes own review (`403 FORBIDDEN_OWNERSHIP` for other users) and recalculates product rating. |

---

## 8. Seller Workspace & Product Media

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/seller/apply` | Auth | Submit or re-submit (after rejection) seller application `{ storeName, specialty, location, description? }`. Sets user role to `seller_pending` and records audit log. |
| `GET` | `/api/v1/seller/application` | Auth | Returns current user's `SellerProfile` application (or `null`). |
| `GET` | `/api/v1/seller/dashboard` | Approved Seller | Returns seller product, stock, and order metrics. |
| `GET` | `/api/v1/seller/products` | Approved Seller | `?page=&limit=&status=all\|active\|draft\|archived`. Lists only products owned by `req.user.id`. |
| `POST` | `/api/v1/seller/uploads/product-image` | Approved Seller | Rate limit: 30 / 15m (user/IP). Raw binary `image/jpeg`, `image/png`, or `image/webp` (`<= 2 MB`), verified via magic bytes, saved with UUID filename, returns `201` `{ imageUrl, mimeType, sizeBytes }`. |
| `POST` | `/api/v1/seller/products` | Approved Seller | Creates seller-owned product (`imageUrl` / `galleryUrls` validated as safe `/uploads/products/`, `/images/`, or HTTP(S) URLs). |
| `PATCH` | `/api/v1/seller/products/:id` | Approved Seller | Updates own product (`403 FORBIDDEN_OWNERSHIP` for another seller's product). |
| `GET` | `/api/v1/seller/orders` | Approved Seller | Lists orders containing items owned by `req.user.id`, scoped to the seller's own line items and city/country destination only. |
| `PATCH` | `/api/v1/seller/orders/:orderId/items/:productId/status` | Approved Seller | Body: `{ status: "Confirmed" \| "Shipped" \| "Delivered" }`. Enforces valid transitions (`Placed -> Confirmed -> Shipped -> Delivered`), updates aggregate `order.status`, logs audit entry, and emits persisted Socket.IO customer notification. |

---

## 9. Admin Moderation & Oversight

All `/admin` endpoints require `requireAuth` + `requireRole("admin")`.

| Method | Path | Query / Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/admin/overview` | — | Returns counts for users, pending/approved/rejected sellers, active/draft/archived products, demo orders, and audit logs. |
| `GET` | `/api/v1/admin/seller-applications` | `?status=all\|pending\|approved\|rejected` | Lists seller applications. |
| `GET` | `/api/v1/admin/seller-applications/:id` | `:id` | Returns application details. |
| `PATCH` | `/api/v1/admin/seller-applications/:id/status` | `{ status: "approved" \| "rejected", rejectionReason? }` | Approves or rejects application, updates user role, records audit log. Rejects repeated same-status transitions (`400 INVALID_STATUS_TRANSITION`). |
| `GET` | `/api/v1/admin/products` | `?status=all\|active\|draft\|archived&page=1&limit=20` | Lists platform products for moderation. |
| `PATCH` | `/api/v1/admin/products/:id/status` | `{ status: "active" \| "draft" \| "archived", reason? }` | Moderates product visibility and records audit log. |
| `GET` | `/api/v1/admin/users` | `?page=1&limit=10&role=all\|customer\|seller_pending\|seller_approved\|admin&status=all\|active\|disabled&q=` | Paginated user listing with safe projection (`passwordHash` and reset fields excluded). |
| `PATCH` | `/api/v1/admin/users/:id/status` | `{ isActive: boolean }` | Enables/disables user; blocks self-disable (`400 SELF_DISABLE_FORBIDDEN`); increments `tokenVersion` on disable; records `ADMIN_USER_ENABLED` / `ADMIN_USER_DISABLED`. |
| `GET` | `/api/v1/admin/orders` | `?page=1&limit=10&status=all\|Placed\|Confirmed\|Shipped\|Delivered` | Paginated read-only oversight of demo orders. |
| `GET` | `/api/v1/admin/orders/:id` | `:id` | Read-only demo order detail with customer and line-item `lineStatus`. |
| `GET` | `/api/v1/admin/reviews` | `?page=1&limit=10&status=all\|published\|hidden&rating=1..5` | Paginated review moderation list (omits `userId` and customer email PII). |
| `PATCH` | `/api/v1/admin/reviews/:id/status` | `{ status: "published" \| "hidden", reason? }` | Moderates review visibility idempotently, recalculates `Product.rating` and `Product.reviewCount`, and records `ADMIN_REVIEW_MODERATED` audit log on status change. |
| `GET` | `/api/v1/admin/categories` | — | Lists all categories (active and inactive) with `parentId`, `parentName`, `childCount`, and `productCount`. |
| `POST` | `/api/v1/admin/categories` | `{ name, slug?, subtitle?, parentId?, icon?, imageUrl?, verified?, isActive? }` | Creates a root or child category, validates active parent existence, and records `CATEGORY_CREATED` audit log. |
| `PATCH` | `/api/v1/admin/categories/:id` | `{ name?, slug?, subtitle?, parentId?, icon?, imageUrl?, verified?, isActive? }` | Updates category metadata/parent while preventing self-parenting and circular hierarchies; syncs product `categorySlug` on slug change. |
| `DELETE` | `/api/v1/admin/categories/:id` | `:id` | Deletes a leaf category; blocks with `409 CATEGORY_HAS_CHILDREN` or `409 CATEGORY_HAS_PRODUCTS` if referenced. |
| `GET` | `/api/v1/admin/audit-logs` | `?page=1&limit=20` | Paginated admin/security audit trail. |

---

## 10. Notifications & Realtime (Socket.IO)

### REST Endpoints (`requireAuth`)
| Method | Path | Query / Params | Description |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | `?unread=true\|false&page=1&limit=20` | Returns persisted notifications for `req.user.id` plus `meta.unreadCount`. |
| `PATCH` | `/api/v1/notifications/read-all` | — | Marks all unread notifications for `req.user.id` as read. |
| `PATCH` | `/api/v1/notifications/:id/read` | `:id` | Marks a single owned notification as read (`404` if not owned/missing). |

### Socket.IO (`backend/src/realtime/socketServer.ts`)
- **Handshake Auth**: Supply JWT in `socket.handshake.auth.token` or `Authorization: Bearer <token>`. Invalid, expired, disabled, or `tokenVersion`-mismatched tokens are rejected with `UNAUTHORIZED`.
- **Rooms**: Server automatically joins the socket to `user:${userId}`. Client-initiated `room:join` requests are rejected (`FORBIDDEN_ROOM_ACCESS`).
- **Events**:
  - `realtime:ready` (`{ userId }`) on connection
  - `notification:new` when a persisted order/seller notification is created
- **Reconnect Recovery**: Frontend re-fetches `GET /api/v1/notifications` on Socket.IO `connect` to recover missed events.
