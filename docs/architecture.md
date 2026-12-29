# SubscribeBox — System Architecture

This document describes the actual architecture implemented in the SubscribeBox codebase (Steps 1–13).

## High-Level Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend (React 19 + Vite 6 + Vercel)"]
    UI["Public, Auth, Customer & Admin Pages"]
    CTX["AuthContext & ToastContext"]
    AX["Axios Client (Bearer JWT + 401 Interceptor)"]
    UI --> CTX
    UI --> AX
  end

  subgraph Server["Backend API (Node.js + Express 4 + Render)"]
    SEC["Helmet + CORS + Trust Proxy + Rate Limiters"]
    RAW["Stripe Raw-Body Middleware (before express.json)"]
    AUTH["authenticate & authorizeRoles Middleware"]
    ROUTES["REST Controllers & Validators"]
    SVC["Business Services (Sync, Activity, Churn, AI, Email, Analytics, Reports)"]
    CRON["node-cron Nightly Churn Job (optional via ENABLE_CHURN_CRON)"]
    SEC --> RAW
    SEC --> AUTH
    AUTH --> ROUTES
    ROUTES --> SVC
    CRON --> SVC
  end

  subgraph External["Data & External Services"]
    DB[("MongoDB Atlas (Mongoose 9)")]
    STRIPE["Stripe API & Webhooks (Test Mode)"]
    GEMINI["Google Gemini API (@google/genai)"]
    SMTP["SMTP Server (Nodemailer)"]
  end

  AX -- "HTTPS JSON / CSV Blob" --> SEC
  STRIPE -- "POST /api/stripe/webhook or /api/webhooks/stripe" --> RAW
  SVC --> DB
  SVC -- "Checkout, Plans, Cancel, Resume" --> STRIPE
  SVC -- "Structured JSON Retention Drafts" --> GEMINI
  SVC -- "HTML-Escaped Transactional & Approved Emails" --> SMTP
```

## 1. Frontend Architecture (`frontend/src/`)
- **Entry & Routing:** [main.jsx](../frontend/src/main.jsx) renders [App.jsx](../frontend/src/App.jsx) using `BrowserRouter` with nested layouts: `PublicLayout`, `AuthLayout`, `CustomerLayout`, and `AdminLayout`.
- **State & Auth:** `AuthContext` stores the Bearer JWT in `localStorage` (`subscribebox_token`), restores sessions via `GET /api/auth/me`, and handles `401` expiry via an Axios response interceptor registered in [api.js](../frontend/src/services/api.js).
- **Route Guards:** `ProtectedRoute` blocks unauthenticated users while verifying tokens; `RoleBasedRoute` separates `customer` (`/customer/*`) and `admin` (`/admin/*`) portals.
- **API Layer:** Feature-scoped Axios wrappers live in `frontend/src/services/` (`authService`, `subscriptionService`, `invoiceService`, `activityService`, `churnService`, `retentionService`, `emailService`, `analyticsService`, `reportService`).
- **Build & Hosting:** Vite builds with manual Rollup chunks (`icons`, `vendor`, `http`). [frontend/vercel.json](../frontend/vercel.json) configures SPA rewrites (`/(.*) -> /index.html`) and security headers.

## 2. Backend Architecture (`backend/`)
- **Separation of Concerns:** [app.js](../backend/app.js) configures middleware and routes; [server.js](../backend/server.js) validates environment variables, connects MongoDB, manages graceful shutdown (`SIGINT`/`SIGTERM`), and conditionally starts the cron job.
- **Middleware Order (Critical):**
  1. `app.set('trust proxy', 1)` & `app.disable('x-powered-by')`
  2. `helmet()` security headers
  3. Multi-origin `cors()` allowlist parsed from `FRONTEND_URL`
  4. `morgan()` HTTP request logger
  5. Stripe webhook routes (`/api/webhooks/stripe` and `/api/stripe/webhook`) mounted with `express.raw({ type: 'application/json' })` **before** `express.json()`
  6. `express.json({ limit: '100kb' })` and `express.urlencoded({ extended: true, limit: '100kb' })`
  7. `apiRateLimiter` (`300 req / 15 min`, skips `/health`)
  8. Mounted API routers (`/api/health`, `/api/auth`, `/api/subscriptions`, `/api/invoices`, `/api/admin/*`)
  9. `notFoundMiddleware` and centralized `errorMiddleware` (hides stack traces & raw `5xx` details when `NODE_ENV=production`)

## 3. Core Flows

### Authentication & RBAC Flow
```mermaid
sequenceDiagram
  actor User
  participant FE as React Frontend
  participant API as Express Auth API
  participant DB as MongoDB (User & Activity)

  User->>FE: Submit Login Form
  FE->>API: POST /api/auth/login
  API->>DB: Find user (+password)
  API->>API: bcrypt.compare() & check isActive
  API->>DB: Update lastLoginAt + record customer_login
  API-->>FE: 200 { token (JWT), safe user }
  FE->>FE: Store token & redirect by role
  FE->>API: Protected Request (Authorization: Bearer JWT)
  API->>API: Verify JWT signature & expiry
  API->>DB: Reload live User record (never trust client role)
  API->>API: authorizeRoles('admin' | 'customer')
  API-->>FE: 200 Data or 401/403 Error
```

### Stripe Payment & Webhook Processing Flow
1. Authenticated customer selects a plan (`starter`, `professional`, or `enterprise`) and billing interval (`month` or `year`).
2. `POST /api/subscriptions/checkout` resolves the authoritative Stripe Price ID on the backend (`backend/config/plans.js`), creates or reuses the Stripe Customer (`stripeCustomerId`), and starts a Checkout Session with `trial_period_days: 7`.
3. Stripe redirects the browser to `/customer/subscription/success` (which **never** assumes payment succeeded from URL parameters — it reads live MongoDB state synced by webhooks).
4. Stripe sends signed events to `/api/stripe/webhook` (or `/api/webhooks/stripe`).
5. `handleStripeWebhook` verifies the raw-body signature using `stripe.webhooks.constructEvent()`, records the event ID in `StripeEvent` for idempotency (reclaiming only previously `failed` events for retry), syncs `Subscription` and `Invoice` documents, and triggers SMTP notifications (`subscription_created`, `subscription_canceled`, `payment_success`, `payment_failed`, `subscription_renewed`).

### Customer Activity & Churn Assessment Flow
1. Server-side actions (`customer_login`, `viewed_invoice`, checkout, plan change, cancel, resume) and deduplicated frontend `useActivityTracking` events (`eventId` unique sparse per user) write sanitized records to `Activity` (`metadata` stripped of sensitive keys, max 1 KB).
2. Nightly `node-cron` (`backend/jobs/churnScoringJob.js`, optional via `ENABLE_CHURN_CRON`) or manual `POST /api/admin/churn/run-assessment` runs `calculateAllCustomerChurnRisks()` in batches of 10 with an overlap lock.
3. For each eligible customer (`trialing`, `active`, or `past_due`), `evaluateChurnRules()` scores:
   - `NO_LOGIN_7_DAYS`: `+30`
   - `FALLING_USAGE`: `+25`
   - `FAILED_PAYMENT`: `+40` (capped once)
4. Prior `ChurnRisk` snapshot is marked `isLatest: false` and the new snapshot is saved with `isLatest: true` and explicit `dataQuality` flags (`AVAILABLE`, `INSUFFICIENT`, `MISSING`).

### Gemini AI Retention & Email Approval Flow
1. Admin calls `POST /api/admin/retention/generate/:userId`.
2. `buildCustomerRetentionContext()` reads real `User`, `Subscription`, `ChurnRisk`, and `Invoice` data while omitting passwords, email addresses, tokens, and card data.
3. `geminiRetentionService.js` calls Google Gemini (`@google/genai`, default `gemini-2.5-flash`) with a 20s timeout, strips markdown fences, validates JSON schema/enums/lengths, and performs at most 1 repair attempt if malformed.
4. Saved in `RetentionRecommendation` with `status: "pending"`. **No email is sent automatically.**
5. Admin reviews, edits, or approves via `PATCH /api/admin/retention/:recommendationId`.
6. Only `status === "approved"`, unsent recommendations can be delivered via `POST /api/admin/retention/:recommendationId/send-email` strictly to the `User` record email, guarded by `idempotencyKey` in `EmailLog`.

### MongoDB Analytics & Streaming CSV Flow
- **Analytics (`/api/admin/analytics/*`):** Pure backend aggregations over `User`, `Subscription`, `Invoice`, `Activity`, and `ChurnRisk` grouped strictly by UTC date buckets and currency.
- **Reports (`/api/admin/reports/*`):** Paginated JSON previews plus cursor-streamed UTF-8 CSV exports (`batchSize: 200`, `MAX_EXPORT_ROWS = 5000`, RFC-4180 quoting, formula-injection neutralization).

