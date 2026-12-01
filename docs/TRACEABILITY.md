# NexCart Requirement-to-Implementation Traceability (v1.3)

Maps approved requirements from `NexCart_Implementation_Ready_Master_Documentation_v1.3.pdf` to implemented backend/frontend modules and automated verification suites.

## Core Requirements (`P0` / `P1`)

| ID | Feature | Backend Implementation | Frontend Implementation | Automated Tests |
|---|---|---|---|---|
| **AUTH-001** | Register & Login (validate, hash, safe errors, rate limit) | `backend/src/controllers/authController.ts`, `backend/src/routes/authRoutes.ts`, `backend/src/models/User.ts`, `backend/src/middleware/rateLimit.ts` | `frontend/src/components/layout/AuthModal.tsx`, `frontend/src/services/authCartOrderApi.ts` | `backend/src/scripts/testPasswordResetTask8.ts`, Newman Auth collection |
| **AUTH-002** | Secure Session, Logout Invalidation & Password Reset | `backend/src/middleware/auth.ts` (`tokenVersion`), `backend/src/controllers/authController.ts` (`logout`, `forgotPassword`, `resetPassword`), `backend/src/utils/email.ts` | `frontend/src/context/MarketplaceContext.tsx`, `frontend/src/pages/ForgotPasswordPage.tsx`, `frontend/src/pages/ResetPasswordPage.tsx` | `backend/src/scripts/testPasswordResetTask8.ts`, `frontend/src/pages/PasswordResetPages.test.tsx`, Newman |
| **CAT-001** | Catalog Filtering, Sorting & Pagination | `backend/src/controllers/productController.ts`, `backend/src/controllers/categoryController.ts`, `backend/src/routes/catalogRoutes.ts`, `backend/src/models/Product.ts`, `backend/src/models/Category.ts` | `frontend/src/pages/HomePage.tsx`, `frontend/src/pages/CatalogPage.tsx`, `frontend/src/pages/ProductDetailPage.tsx`, `frontend/src/services/catalogApi.ts` | `frontend/src/App.test.tsx`, `frontend/src/pages/CatalogAndPdp.test.tsx`, `frontend/src/services/catalogApi.test.ts`, Newman |
| **CART-001** | Bounded Cart, Stock/Price Revalidation & Guest Cart Merge | `backend/src/controllers/cartController.ts` (`reconcileCart`, `mergeCart`), `backend/src/routes/cartRoutes.ts`, `backend/src/models/Cart.ts` | `frontend/src/context/MarketplaceContext.tsx`, `frontend/src/pages/CartPage.tsx`, `frontend/src/components/layout/DemoCartDrawer.tsx` | `backend/src/scripts/testCartMergeTask12.ts`, `backend/src/scripts/testTask6.ts`, `frontend/src/context/GuestCartMerge.test.tsx`, `frontend/src/pages/OrdersAndCartTask6.test.tsx`, `frontend/src/pages/CartAndCheckout.test.tsx`, Newman |
| **CHK-001** | Demo Checkout (server totals, `DEMO_UNPAID`, idempotency) | `backend/src/controllers/orderController.ts` (`createDemoOrder`), `backend/src/routes/orderRoutes.ts` | `frontend/src/pages/DemoCheckoutPage.tsx`, `frontend/src/services/authCartOrderApi.ts` | `frontend/src/pages/CartAndCheckout.test.tsx`, Newman Orders suite |
| **ORD-001** | Immutable Purchase-Time Order Snapshots & History | `backend/src/models/Order.ts`, `backend/src/controllers/orderController.ts` (`listOrders`, `getOrderById`) | `frontend/src/pages/OrdersPage.tsx` | `backend/src/scripts/testTask6.ts`, `frontend/src/pages/OrdersAndCartTask6.test.tsx`, Newman |
| **SELL-001** | Seller Ownership, Approval Gate, Media & Line Fulfillment | `backend/src/middleware/auth.ts` (`requireApprovedSeller`), `backend/src/controllers/sellerController.ts`, `backend/src/controllers/uploadController.ts`, `backend/src/models/SellerProfile.ts` | `frontend/src/pages/SellerWorkspacePage.tsx`, `frontend/src/components/seller/SellerProductFormModal.tsx`, `frontend/src/services/sellerAdminApi.ts` | `backend/src/scripts/testSellerMedia.ts`, `backend/src/scripts/testTask6.ts`, `frontend/src/pages/SellerWorkspacePage.test.tsx`, Newman |
| **ADM-001** | Admin Authorization, Moderation (Sellers/Products/Users/Orders/Reviews) & Audit Logs | `backend/src/routes/adminRoutes.ts`, `backend/src/controllers/adminController.ts`, `backend/src/models/AuditLog.ts`, `backend/src/utils/audit.ts` | `frontend/src/pages/AdminWorkspacePage.tsx`, `frontend/src/services/sellerAdminApi.ts` | `backend/src/scripts/testAdminTask7.ts`, `backend/src/scripts/testAdminReviewsTask11.ts`, `frontend/src/pages/AdminWorkspacePage.test.tsx`, Newman |
| **RT-001** | Authenticated Sockets, Private Rooms, Persistence & Reconnect | `backend/src/realtime/socketServer.ts`, `backend/src/models/Notification.ts`, `backend/src/controllers/notificationController.ts`, `backend/src/utils/notifications.ts` | `frontend/src/context/MarketplaceContext.tsx`, `frontend/src/components/layout/NotificationsDrawer.tsx`, `frontend/src/services/notificationApi.ts` | `backend/src/scripts/testRealtime.ts`, `frontend/src/components/layout/NotificationsDrawer.test.tsx`, Newman |

## Additional MVP Features & Decisions

| Area | Implementation | Tests |
|---|---|---|
| **Customer Wishlist** | `backend/src/models/SavedProduct.ts`, `backend/src/controllers/wishlistController.ts`, `frontend/src/pages/WishlistPage.tsx` | `backend/src/scripts/testWishlist.ts`, `frontend/src/pages/WishlistPage.test.tsx`, Newman |
| **Verified-Purchase Reviews** | `backend/src/models/Review.ts`, `backend/src/controllers/reviewController.ts`, `frontend/src/components/storefront/ProductReviewsSection.tsx` | `backend/src/scripts/testReviews.ts`, `backend/src/scripts/testAdminReviewsTask11.ts`, `frontend/src/components/storefront/ProductReviewsSection.test.tsx`, Newman |
| **Design Tokens & Accessibility** | `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css` (`prefers-reduced-motion`), `frontend/src/components/ui/*` | `frontend/src/components/ui/ui.test.tsx`, ESLint, Vitest, Browser QA |

## Screen Inventory (`SCR-01` – `SCR-11`) & Journeys (`JRN-01` – `JRN-05`)

- `SCR-01` Home -> `frontend/src/pages/HomePage.tsx` (`JRN-01`)
- `SCR-02` Catalog Listing -> `frontend/src/pages/CatalogPage.tsx` (`JRN-01`)
- `SCR-03` Product Detail -> `frontend/src/pages/ProductDetailPage.tsx` (`JRN-01`)
- `SCR-04` Auth & Recovery -> `frontend/src/components/layout/AuthModal.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`
- `SCR-05` Cart -> `frontend/src/pages/CartPage.tsx`, `DemoCartDrawer.tsx` (`JRN-02`)
- `SCR-06` Demo Checkout -> `frontend/src/pages/DemoCheckoutPage.tsx` (`JRN-02`)
- `SCR-07` Orders -> `frontend/src/pages/OrdersPage.tsx` (`JRN-02`)
- `SCR-08` Seller Workspace -> `frontend/src/pages/SellerWorkspacePage.tsx` (`JRN-03`, `JRN-04`)
- `SCR-09` Admin Workspace -> `frontend/src/pages/AdminWorkspacePage.tsx` (`JRN-05`)
- `SCR-10` Notifications -> `frontend/src/components/layout/NotificationsDrawer.tsx` (`JRN-04`)
- `SCR-11` System States -> `frontend/src/components/states/SystemStates.tsx`

## Deferred / Pending Approval Items

- Live payment processing (`paymentMode` remains `DEMO_UNPAID`)
- Production deployment, backups, monitoring, and HTTPS proxy termination (`trust proxy`)
- Approved SMTP email transport provider and credentials (currently `mode: "unconfigured"`)
- Cloud object storage provider adapter (currently local `/uploads/products`)
- Business decisions on shipping/tax responsibility, multi-market FX policy, and privacy data-deletion/retention endpoints
