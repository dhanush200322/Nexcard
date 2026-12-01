# NexCart — Global Commerce Marketplace (MERN MVP v1.3)

NexCart is a modular MERN e-commerce marketplace featuring a multi-currency storefront, server-validated demo cart and unpaid checkout, guest-cart merge on login/registration, verified-purchase reviews, customer wishlist, seller product media & fulfillment workspace, admin moderation & oversight, and authenticated Socket.IO notifications.

> **Scope Note:** NexCart is in **MVP / Hardening** mode. Live payment processing (`paymentMode: "DEMO_UNPAID"`), production deployment, cloud object storage, and live SMTP email delivery remain deferred/unconfigured until explicit approval.

---

## Architecture

- **Frontend**: React 18 + TypeScript + Vite (`frontend/`)
  - Design tokens (`frontend/src/styles/tokens.css`, aligned with `NexCart_Design_Tokens_v1.3.css`)
  - State & realtime sync (`MarketplaceContext.tsx` + Socket.IO client)
- **Backend**: Node.js + Express + TypeScript + Mongoose + Socket.IO (`backend/`)
  - Strict Zod request validation (`validateRequest`), JWT `tokenVersion` revocation (`requireAuth`, `requireRole`, `requireApprovedSeller`), `helmet`, CORS allowlist, and pluggable rate limiting (`RateLimitStore` / `InMemoryRateLimitStore`)
- **Database**: MongoDB / MongoDB Atlas

---

## Documentation Index

- [API Reference](docs/API_REFERENCE.md) — All implemented REST endpoints, Socket.IO events, auth rules, validation, and error formats
- [Deployment & Production Readiness Guide](docs/DEPLOYMENT.md) — Production environment setup, health/readiness probes, CORS/HTTPS, MongoDB backup/restore, and scaling limits
- [Requirement Traceability](docs/TRACEABILITY.md) — Mapping of v1.3 requirements, screens, and journeys to source files and tests
- [Changelog](CHANGELOG.md) — Summary of completed implementation tasks
- [Backend Environment Template](backend/.env.example) & [Frontend Environment Template](frontend/.env.example)

---

## Local Development Setup

### 1. Prerequisites
- Node.js 20+ and npm
- MongoDB (local instance or MongoDB Atlas cluster with your IP whitelisted)

### 2. Configure Environment Files
```bash
# Backend
cp backend/.env.example backend/.env
# Edit backend/.env with your MONGODB_URI and dev JWT_SECRET

# Frontend
cp frontend/.env.example frontend/.env
```

### 3. Install Dependencies & Seed Data
```bash
# Backend
cd backend
npm install
npm run seed
# Optional: seed admin account (requires ADMIN_SEED_PASSWORD min 8 chars)
# ADMIN_SEED_PASSWORD=YourDevPassword123! npx tsx src/scripts/seedAdmin.ts

# Frontend
cd ../frontend
npm install
```

### 4. Start Development Servers
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend App (http://localhost:5173)
cd frontend
npm run dev
```

---

## Verification Commands

### Frontend
```bash
cd frontend
npm run lint
npm run typecheck
npm run build
npm test
```

### Backend (requires running MongoDB & backend server on `http://localhost:5000` for HTTP/Socket integration scripts)
```bash
cd backend
npm run typecheck
npm run build

# Run all 12 backend integration & security suites in an isolated test server (recommended)
npm run test:all

# Or run individual Feature & Security Integration Suites against a running server
npm run test:prod
npm run test:privacy
npm run test:categories
npm run test:cart-merge
npm run test:task6
npm run test:security
npm run test:admin
npm run test:admin-reviews
npm run test:reviews
npm run test:wishlist
npm run test:seller-media
npm run test:realtime

# Postman / Newman Collection (run npm run seed first)
npm run seed
npx newman run postman/NexCart_Backend_API.postman_collection.json \
  -e postman/NexCart_Local_Development.postman_environment.json \
  --env-var "adminPassword=YourAdminPassword"
```
