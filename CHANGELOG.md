# Changelog

All notable implementation milestones on NexCart (`main` branch).

## Unreleased (Task 13)
- **API & Environment Documentation**: Added `README.md`, `docs/API_REFERENCE.md`, `docs/TRACEABILITY.md`, and `CHANGELOG.md`; updated `backend/.env.example` with `PASSWORD_RESET_EXPIRES_MINUTES`, `FRONTEND_URL`, `SMTP_*`, and `ADMIN_SEED_*` placeholders.

## Task 12 (`ef74c77`) — Guest Cart Merge & Login Reconciliation
- Added idempotent `POST /api/v1/cart/merge` endpoint with server-side price/stock validation, variant matching, and `lastMergeKey` replay protection.
- Added `localStorage` guest-cart persistence (`nexcart.guest.cart.v1`), automatic merge on login/registration, and recoverable error + retry UX in `CartPage` and `DemoCartDrawer`.

## Task 11 (`d740dff`) — Admin Review Moderation & Rating Integrity
- Added `GET /api/v1/admin/reviews` and `PATCH /api/v1/admin/reviews/:id/status` with `recalculateProductRating` and `ADMIN_REVIEW_MODERATED` audit logs (`AuditEntityType: "Review"`).
- Added Review Moderation section to `AdminWorkspacePage`, fixed `Modal` portal/focus behavior, and added windowed ellipsis pagination in `Pagination`.

## Task 9 (`2ada66e`) — Design-Token Cleanup
- Aligned hardcoded CSS colors across `CatalogPage.css`, `global.css`, `Button.css`, `SellerWorkspacePage.css`, `ProductReviewsSection.css`, `PasswordResetPages.css`, and `Header.css` with approved `--nc-*` design tokens.

## Task 8 (`ebb4d23`) — Password Reset & Rate-Limit Hardening
- Added `POST /api/v1/auth/forgot-password` and `POST /api/v1/auth/reset-password` using SHA-256 hashed tokens, short expiry, atomic one-time use, and `tokenVersion` session invalidation (with unconfigured SMTP adapter guard).
- Refactored `rateLimit.ts` around `RateLimitStore` (`InMemoryRateLimitStore`) with endpoint-specific limits, `Retry-After`, and `X-RateLimit-*` headers.
- Added `ForgotPasswordPage` and `ResetPasswordPage` plus `"Forgot password?"` link in `AuthModal`.

## Task 7 (`e78916b`) — Admin User & Order Management
- Added `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/status` (with self-disable guard and session invalidation), `GET /api/v1/admin/orders`, and `GET /api/v1/admin/orders/:id`.
- Added User Management and Demo Order Oversight panels to `AdminWorkspacePage`.

## Task 6 (`5740ede`) — Order Fulfillment & Cart Reconciliation
- Added Seller `Mark Delivered` flow, multi-item aggregate order status calculation, customer Orders pagination + Order Detail modal, and cart price/stock reconciliation notices.

## Earlier Milestones (Tasks 1–5 / Phases 1–5)
- `729fc7d`: Verified-purchase reviews and product rating aggregation (`Task 4`).
- `4c21d04`: Customer wishlist and saved items (`Task 3`).
- `5c1dcd7`: Seller product media upload (magic-byte validated) and editing (`Task 2`).
- `c170acf`: Checkout security, accessibility, and UX polish (`Task 1`).
- `b40ec64`: Authenticated Socket.IO notifications, `NotificationsDrawer`, and reconnect recovery.
- `dfcb5ed` / `4d345f2`: Seller application, admin moderation, and audit logging.
- `33915ad`: JWT auth, persistent cart, and `DEMO_UNPAID` demo orders.
- `4f7b8fb`: Express/MongoDB catalog API, Postman/Newman suite, and storefront integration.
