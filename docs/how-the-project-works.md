# How SubscribeBox Works — Beginner-Friendly Walkthrough

Every major workflow broken into five simple steps: **Frontend Action → Backend API → Database Operation → External Service → Result Shown**.

---

### 1. Customer Registration
1. **Frontend:** User submits Name, Email, Password at `/register`.
2. **Backend API:** `POST /api/auth/register` validates fields, checks duplicate email, hashes password with `bcryptjs`, and hardcodes `role: 'customer'`.
3. **Database:** Inserts new `User` document (`onboardingCompleted: false`).
4. **External Service:** None.
5. **Result:** Returns `{ token, user }`, saves JWT, redirects to `/customer` (showing optional 3-step Welcome Guide).

### 2. Login
1. **Frontend:** User submits Email & Password at `/login`.
2. **Backend API:** `POST /api/auth/login` compares bcrypt password hash and checks `isActive`.
3. **Database:** Updates `User.lastLoginAt` and logs `customer_login` in `Activity` (for customers).
4. **External Service:** None.
5. **Result:** Returns JWT + safe user; redirects customers to `/customer`, admins to `/admin`.

### 3. JWT Authentication (Every Protected Request)
1. **Frontend:** Axios interceptor automatically attaches `Authorization: Bearer <JWT>`.
2. **Backend API:** `authenticate` verifies signature & expiry via `JWT_SECRET`.
3. **Database:** Reloads live `User` record to check `isActive` and real `role`.
4. **External Service:** None.
5. **Result:** Request proceeds (`200`), or returns `401` (clears token & redirects to `/login`) / `403`.

### 4. Subscription Creation & Stripe Checkout
1. **Frontend:** Customer clicks **Select Plan** on `/pricing`.
2. **Backend API:** `POST /api/subscriptions/checkout` resolves authoritative Price ID from `backend/config/plans.js` and prevents duplicate active subs.
3. **Database:** Saves `stripeCustomerId` on `User` if newly created; logs `started_checkout` in `Activity`.
4. **External Service:** Creates Stripe Customer + Checkout Session (`mode: 'subscription'`, `trial_period_days: 7`).
5. **Result:** Redirects browser to Stripe-hosted Test Mode Checkout page.

### 5. Trial Period Activation & Webhook Sync
1. **Frontend:** Stripe redirects back to `/customer/subscription/success`, which polls `GET /api/subscriptions/my-subscription`.
2. **Backend API:** `POST /api/stripe/webhook` verifies raw-body HMAC signature and claims event ID in `StripeEvent`.
3. **Database:** Upserts `Subscription` (`status: 'trialing'`, `trialStart`, `trialEnd`) + creates `trial_ending` `Notification`.
4. **External Service:** Stripe sends signed webhook; Nodemailer sends trial confirmation email (if SMTP configured).
5. **Result:** Customer Overview shows live **Trial Countdown** and `/customer/subscription` shows plan details.

### 6. Invoice Storage & Access
1. **Frontend:** Customer visits `/customer/billing` or clicks an invoice.
2. **Backend API:** `GET /api/invoices/my-invoices`, `GET /api/invoices/:id`, `GET /api/invoices/:id/pdf` enforce ownership.
3. **Database:** Reads real `Invoice` records synced from `invoice.*` webhooks; logs `viewed_invoice` activity.
4. **External Service:** Fetches full invoice from Stripe if PDF URL missing; links directly to Stripe-hosted HTTPS PDF.
5. **Result:** Shows table, detail modal, and safe PDF download.

### 7. Customer Activity Tracking
1. **Frontend:** `useActivityTracking` sends page views with a unique `eventId` (deduplicated against React Strict Mode double mounts).
2. **Backend API:** `POST /api/activity/track` validates allowed actions and strips sensitive metadata keys.
3. **Database:** Inserts into `Activity` (unique sparse `{ user, eventId }`).
4. **External Service:** None.
5. **Result:** Activity appears live on `/customer` and `/admin` summaries.

### 8. Churn Score Calculation
1. **Frontend:** Admin clicks **Run Assessment** on `/admin/churn` (or nightly `node-cron` runs).
2. **Backend API:** `POST /api/admin/churn/run-assessment` triggers `calculateAllCustomerChurnRisks()` with overlap lock.
3. **Database:** Reads `User.lastLoginAt`, `Activity` (two 7-day windows), `Subscription`, and `Invoice`; marks old `ChurnRisk` `isLatest: false` and inserts new snapshot (`isLatest: true`).
4. **External Service:** None (pure deterministic rules: `+30` / `+25` / `+40`, max `95`).
5. **Result:** `/admin/churn` displays `LOW`/`MEDIUM`/`HIGH` scores and `dataQuality` flags.

### 9. Gemini AI Retention Recommendation
1. **Frontend:** Admin clicks **Generate Recommendation** on `/admin/retention`.
2. **Backend API:** `POST /api/admin/retention/generate/:userId` builds secret-free context and validates Gemini JSON output.
3. **Database:** Reads `ChurnRisk` + `Subscription` + `Invoice`; saves `RetentionRecommendation` as `status: 'pending'`.
4. **External Service:** Calls Google Gemini API (`@google/genai`, 20s timeout, max 1 repair retry).
5. **Result:** Displays draft strategy, offer suggestion, subject, and message for human review.

### 10. Admin Review, Approval & Email Sending
1. **Frontend:** Admin edits text if needed, clicks **Approve**, confirms, then clicks **Send Email**.
2. **Backend API:** `PATCH /api/admin/retention/:id` saves approval; `POST /api/admin/retention/:id/send-email` blocks non-approved or already-sent drafts.
3. **Database:** Creates admin `retention_approved` `Notification`; logs `EmailLog` with unique `idempotencyKey`.
4. **External Service:** Sends HTML-escaped email via Nodemailer SMTP strictly to the `User` record email.
5. **Result:** Displays SMTP-accepted status (`sent`) or sanitized failure error with retry option (capped at `3`).

### 11. Admin Analytics Dashboard
1. **Frontend:** Admin opens `/admin` and picks a date range (`7d`/`30d`/`90d`/`12m`/custom).
2. **Backend API:** 6 endpoints under `/api/admin/analytics/*` run MongoDB aggregations and pure helpers (`calculateMrrFromSubscriptions`, `calculateArr`, `calculateChurnRate`).
3. **Database:** Aggregates `User`, `Subscription`, `Invoice`, `Activity`, and `ChurnRisk` strictly by UTC date & currency.
4. **External Service:** None.
5. **Result:** Renders live KPI cards, trend charts, and recent subscription activity.

