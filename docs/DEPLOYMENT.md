# NexCart Production Readiness & Deployment Guide

This guide covers preparing NexCart for a single-instance production deployment, verifying health and readiness probes, configuring HTTPS/CORS/proxy headers, and backing up MongoDB data.

> **Scope Reminder:** NexCart currently runs in **MVP / Hardening** mode. Live payment processing (`DEMO_UNPAID`), SMTP email delivery, cloud object storage, and multi-instance Redis adapters are not activated and require explicit approval before production launch.

---

## 1. Required Production Environment Variables

### Backend (`backend/.env` or platform environment)
| Variable | Required in Production | Rules / Safe Example |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Optional (default `5000`) | `5000` (or platform-injected port) |
| `MONGODB_URI` | Yes | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority` |
| `JWT_SECRET` | Yes | Explicit random secret, **>= 32 characters**; placeholder/dev strings are rejected at startup |
| `JWT_EXPIRES_IN` | Optional (default `7d`) | `7d` (or shorter, e.g. `1d`, per policy) |
| `CORS_ORIGIN` | Yes | Explicit comma-separated `https://` origin(s), e.g. `https://shop.example.com` (`*` is rejected) |
| `TRUST_PROXY` | Recommended | `1` when running behind a single reverse proxy / load balancer (Nginx, Render, Cloudflare) so rate limiting uses the real client IP |
| `FRONTEND_URL` | Recommended | `https://shop.example.com` (used for password-reset links) |
| `PASSWORD_RESET_EXPIRES_MINUTES` | Optional (default `30`) | `5`–`120` |
| `LOG_LEVEL` | Optional (default `info`) | `info` or `warn` |

### Frontend (`frontend/.env` at build time)
| Variable | Required | Rules / Safe Example |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | `https://api.example.com/api/v1` |
| `VITE_APP_MODE` | Optional | `production` (never set `demo-mock` in production) |
| `VITE_DEFAULT_CURRENCY` | Optional | `USD` |

> **Security Rule:** Never store database URIs, `JWT_SECRET`, or SMTP credentials in `VITE_*` variables—Vite inlines all `VITE_*` variables into the public browser bundle.

---

## 2. Build & Startup Commands

### Backend
```bash
cd backend
npm ci
npm run typecheck
npm run build
NODE_ENV=production npm start
```

### Frontend
```bash
cd frontend
npm ci
npm run lint
npm run typecheck
npm run build
# Serve frontend/dist via static CDN/reverse proxy with SPA fallback to index.html
```

---

## 3. HTTPS, CORS & Reverse Proxy Requirements

1. **Terminate TLS (HTTPS) at the reverse proxy or hosting edge** so JWT `Authorization: Bearer` headers and login credentials are encrypted in transit.
2. **Set `TRUST_PROXY=1`** when behind one reverse proxy hop so Express `req.ip` resolves `X-Forwarded-For` accurately for rate limiting.
3. **Configure `CORS_ORIGIN`** with exact origin(s) (`https://...`). Wildcard `*` is rejected by `validateEnv()` in production, and unapproved origins receive `403 CORS_ORIGIN_DENIED`.
4. **Security headers:** `helmet` is enabled with `Referrer-Policy: strict-origin-when-cross-origin`, `x-powered-by` disabled, and `100kb` JSON/urlencoded body limits.

---

## 4. Health & Readiness Probes

- **Liveness (`GET /api/v1/health` or `/api/health`):** Returns `200` (`status: "ok"`) when the process is running and MongoDB is connected, or `503` (`status: "degraded"`) if disconnected or shutting down. Does not expose internal database names or credentials.
- **Readiness (`GET /api/v1/ready` or `/api/ready`):** Returns `200` (`ready: true`) only when MongoDB is connected and the server is **not** shutting down; returns `503` (`status: "shutting_down"` or `"unavailable"`) immediately upon `SIGINT`/`SIGTERM` so load balancers can drain traffic cleanly.

---

## 5. Database Backup & Recovery Procedure

NexCart uses MongoDB / MongoDB Atlas (`mongoose.set('strictQuery', true)`, `serverSelectionTimeoutMS: 5000`). Startup exits with code `1` if the initial MongoDB connection fails.

### Backup
- **MongoDB Atlas:** Enable automated continuous cloud backups / scheduled snapshots in Atlas before launch.
- **Logical backup (CLI):**
  ```bash
  mongodump --uri="$MONGODB_URI" --archive=nexcart-backup-$(date +%F).gz --gzip
  ```

### Restore & Data Recovery Considerations
```bash
mongorestore --uri="$MONGODB_URI" --archive=nexcart-backup-YYYY-MM-DD.gz --gzip --nsInclude="nexcart.*"
```
- **`Users`:** Restoring an older snapshot may re-enable previously deleted/anonymized accounts or reset `tokenVersion`. After a restore, verify `deletedAt` / `isActive` states and rotate `JWT_SECRET` if session invalidation is required.
- **`Orders`:** Order documents store immutable price/item snapshots (`items`, `totalUsd`) and anonymized shipping fields (`Deleted Customer`) for deleted users; restore `Orders` together with `Products` and `Users` to keep `productId` / `userId` references consistent.
- **`AuditLogs`:** Audit records (`AuditLog`) are append-only security trails; avoid overwriting newer `AuditLog` entries when performing partial collection restores.

---

## 6. Known Infrastructure Limitations (Single-Instance MVP)

1. **Rate Limiting (`InMemoryRateLimitStore`):** Buckets are stored in Node.js memory. Running multiple backend instances requires passing a shared Redis-backed `RateLimitStore` to `createRateLimiter`.
2. **Socket.IO Realtime (`socketServer.ts`):** Uses the default in-memory adapter. Horizontal scaling across multiple instances requires `@socket.io/redis-adapter` (or sticky sessions).
3. **Uploaded Product Media (`backend/uploads/`):** Stored on local disk; multi-instance or ephemeral-container deployments require shared persistent storage or an approved cloud object store (e.g. S3/R2).
4. **Email Delivery:** Password reset tokens are generated and hashed securely in MongoDB, but outbound emails remain disabled until an approved SMTP transport is configured.

---

## 7. Pre-Deployment Checklist

- [ ] `NODE_ENV=production`, strong `JWT_SECRET` (>= 32 chars), and explicit `https://` `CORS_ORIGIN` set.
- [ ] `TRUST_PROXY` matches reverse-proxy hop count (`1` for single proxy).
- [ ] MongoDB Atlas IP allowlist / private networking and automated snapshots enabled.
- [ ] `GET /api/v1/ready` and `GET /api/v1/health` wired to platform health checks.
- [ ] `frontend/dist` built with production `VITE_API_BASE_URL` and verified free of server secrets.
- [ ] Single-instance deployment confirmed (or Redis adapters + shared media storage provisioned).
