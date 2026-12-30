# SubscribeBox — Technical Explanation Guide

This guide explains every core technology and workflow in SubscribeBox in simple, student-friendly language, referencing actual files in this repository.

---

## 1. Why React Was Selected
React lets us split the UI into reusable components (cards, tables, modals, charts, navigation sidebars) and update only the parts that change when state updates (for example, switching Monthly/Yearly on [PricingPage.jsx](../frontend/src/pages/public/PricingPage.jsx) or changing date ranges on [AdminOverviewPage.jsx](../frontend/src/pages/admin/AdminOverviewPage.jsx)). Pairing React 19 with Vite gives fast dev reloads and clean chunk-split production builds ([vite.config.js](../frontend/vite.config.js)).

## 2. Why Node.js and Express Were Selected
Node.js allows using JavaScript across both frontend and backend, keeping the codebase easy to read and maintain. Express provides clean middleware chaining (`helmet` → `cors` → raw Stripe webhook → `express.json` → rate limiter → `authenticate` → `authorizeRoles` → controller → centralized `errorMiddleware`) in [app.js](../backend/app.js).

## 3. Why MongoDB Was Selected
MongoDB (via Mongoose 9 on Atlas) stores flexible SaaS documents cleanly — such as structured churn factor breakdowns (`ChurnRisk`), PII-minimized AI context snapshots (`RetentionRecommendation`), and activity metadata (`Activity`). At the same time, Mongoose schemas enforce enums, validation, unique constraints, and compound indexes for fast aggregations.

## 4. How JWT Authentication Works
1. User signs in via `POST /api/auth/login` ([authController.js](../backend/controllers/authController.js)).
2. Backend checks the password against the bcrypt hash stored in MongoDB (`User.js`).
3. If valid and `isActive` is `true`, [tokenUtils.js](../backend/utils/tokenUtils.js) signs a JWT containing `{ sub: userId, role }` using `process.env.JWT_SECRET` and `JWT_EXPIRES_IN` (default `1d`).
4. Frontend stores the token in `localStorage` and sends `Authorization: Bearer <token>` on every API request via the Axios interceptor in [api.js](../frontend/src/services/api.js).
5. On every protected request, [authMiddleware.js](../backend/middleware/authMiddleware.js) verifies the signature and expiry, then **reloads the live user from MongoDB** so deactivated accounts or changed roles take effect immediately.

## 5. How Role-Based Access Control (RBAC) Works
There are two roles: `customer` and `admin`.
- Public signup (`POST /api/auth/register`) **always** hardcodes `role: 'customer'`.
- Admin accounts are created only manually via [createAdmin.js](../backend/scripts/createAdmin.js).
- On the backend, [roleMiddleware.js](../backend/middleware/roleMiddleware.js) (`authorizeRoles('admin')`) enforces permissions and returns `403 FORBIDDEN` if a customer calls an admin endpoint.
- On the frontend, [RoleBasedRoute.jsx](../frontend/src/components/common/RoleBasedRoute.jsx) redirects users away from unauthorized portals for better UX — but backend checks remain the real security boundary.

## 6. How Stripe Checkout Works
1. Customer clicks **Select Plan** on `/pricing` or `/customer/subscription`.
2. Backend `POST /api/subscriptions/checkout` ([subscriptionController.js](../backend/controllers/subscriptionController.js)) looks up the authoritative recurring Stripe Price ID in [plans.js](../backend/config/plans.js) — **never trusting a price from the browser**.
3. Backend creates or reuses a Stripe Customer ID, configures `trial_period_days: 7`, and returns a Stripe-hosted Checkout Session URL.
4. Customer enters payment details on Stripe's hosted page (Test Mode card `4242 4242 4242 4242`). Card numbers never touch our server or database.

## 7. What a Stripe Webhook Is (and Why It Matters)
A webhook is a server-to-server HTTPS POST request sent directly by Stripe whenever billing state changes (trial started, payment succeeded, payment failed, subscription canceled). We **never** trust browser redirect query params like `?session_id=...` as proof of payment — users could fake a redirect URL.
- Both `/api/stripe/webhook` and `/api/webhooks/stripe` are mounted with `express.raw({ type: 'application/json' })` **before** `express.json()` so `stripe.webhooks.constructEvent()` can verify Stripe's HMAC signature against the exact raw bytes ([stripeWebhookController.js](../backend/controllers/stripeWebhookController.js)).
- `StripeEvent` records every processed event ID uniquely so duplicate deliveries return `200 { duplicate: true }` without double-processing, while previously `failed` events can be reclaimed safely on retry.

## 8. How Invoice Synchronization Works
Whenever Stripe emits `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, or `invoice.marked_uncollectible`, `syncInvoiceFromStripe()` in [stripeSyncService.js](../backend/services/stripeSyncService.js) upserts the real invoice keyed by `stripeInvoiceId`.
- If key fields (like `invoice_pdf`) are missing, it fetches the full invoice from Stripe's API.
- Out-of-order deliveries cannot regress a terminal status (`paid`, `void`, `uncollectible`) back to `draft` or `open`.

## 9. How Customer Activity Is Tracked
- Important backend events (`customer_login`, `viewed_invoice`, `started_checkout`, `requested_plan_change`, `scheduled_cancellation`, `resumed_subscription`) are logged server-side using `recordAction()` in [activityService.js](../backend/services/activityService.js).
- Page visits on the frontend use [useActivityTracking.js](../frontend/src/hooks/useActivityTracking.js) with a unique `eventId` so React Strict Mode / accidental double-mounts don't create duplicates.
- [activityConstants.js](../backend/utils/activityConstants.js) strips sensitive keys (`password`, `token`, `card`, `cvv`, `api_key`, etc.) and caps metadata at 1 KB.

## 10. How Churn Scoring Works (Rule-Based)
Implemented in `evaluateChurnRules()` inside [churnScoringService.js](../backend/services/churnScoringService.js):
- **Rule 1 (`+30`):** No successful login in `>= 7` days. If no login timestamp exists, marks `loginData: "MISSING"` (adds `0`).
- **Rule 2 (`+25`):** Recent 7-day meaningful usage `< 50%` of previous 7-day usage (excludes logins). If previous usage is `0`, marks `usageData: "INSUFFICIENT"` (adds `0`).
- **Rule 3 (`+40`):** Unresolved failed/overdue invoice (`open` / `uncollectible`) or `past_due` subscription — capped at `+40` once regardless of how many failed invoices exist.
- **Total Range:** `0–95` → `LOW` (`0–29`), `MEDIUM` (`30–59`), `HIGH` (`60–95`).
- Only `trialing`, `active`, and `past_due` subscriptions are eligible.

## 11. How Gemini Generates Retention Recommendations
1. [customerContextService.js](../backend/services/customerContextService.js) builds a concise JSON summary without passwords, email addresses, tokens, or card numbers.
2. [geminiRetentionService.js](../backend/services/geminiRetentionService.js) calls Google Gemini (`@google/genai`, default `gemini-2.5-flash`) with a 20s timeout and strict JSON instructions.
3. The backend strips markdown fences, validates allowed enums/lengths, attempts **at most 1 repair call** on invalid JSON, and saves the draft as `pending`.
4. **No email or discount is sent automatically** — an admin must review and explicitly approve it first.

## 12. How `node-cron` Works
[churnScoringJob.js](../backend/jobs/churnScoringJob.js) uses `node-cron` to run `calculateAllCustomerChurnRisks()` on a configurable schedule (`CHURN_CRON_SCHEDULE`, default `0 2 * * *`, `CHURN_CRON_TIMEZONE=UTC`).
- Uses an in-process overlap lock so a manual run and a scheduled run cannot collide (`409 ASSESSMENT_IN_PROGRESS`).
- On sleeping free-tier hosts like Render Free, `ENABLE_CHURN_CRON=false` is recommended in [render.yaml](../render.yaml) — trigger `POST /api/admin/churn/run-assessment` from an external scheduler instead.

## 13. How MRR and ARR Are Calculated
Pure functions in [analyticsHelpers.js](../backend/utils/analyticsHelpers.js):
- **MRR (Monthly Recurring Revenue):** Sum of `status === 'active'` subscriptions only (excludes `trialing`, `canceled`, `past_due`, `incomplete`). Monthly plans count their full monthly price; yearly plans are normalized via `yearlyPrice / 12`.
  - *Example:* 1 Starter monthly (`$9`) + 1 Professional monthly (`$19`) + 1 Enterprise yearly (`$490 / 12 = $40.83`) = **`$68.83` MRR**.
- **ARR (Annual Recurring Revenue):** `MRR × 12` = **`$826.00` ARR**.
- **Churn Rate:** `(canceled during period / active at period start) × 100` (returns `null` / `N/A` if denominator is `0`).

## 14. How CSV Exports Are Generated
[csvGenerator.js](../backend/utils/csvGenerator.js) and [reportService.js](../backend/services/reportService.js) stream MongoDB query cursors (`batchSize: 200`, `MAX_EXPORT_ROWS = 5000`) directly to the HTTP response with:
- A UTF-8 BOM (`\uFEFF`) so Excel renders international characters cleanly.
- RFC-4180 quoting for commas, quotes, and newlines.
- **Formula-injection neutralization:** cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'` so spreadsheets never execute untrusted strings as formulas.

## 15. How Frontend and Backend Communicate
The React app calls REST endpoints through the centralized Axios instance in [api.js](../frontend/src/services/api.js), configured by `VITE_API_BASE_URL` (no `localhost` fallback in production builds). Responses follow a consistent `{ success, message, data | error }` envelope. CSV exports request `responseType: 'blob'`, parse JSON error blobs if an export fails, and revoke temporary Object URLs after download.

## 16. How Deployment Works
- **Frontend → Vercel:** Root directory `frontend/`, build `npm run build`, output `dist/`. [vercel.json](../frontend/vercel.json) rewrites all paths to `/index.html` so refreshing nested routes like `/admin/churn` returns `200` instead of `404`.
- **Backend → Render:** Blueprint [render.yaml](../render.yaml) sets `rootDir: backend`, `startCommand: npm start`, `healthCheckPath: /api/health`, `NODE_ENV=production`, and `sync: false` for secrets.
- **Database → MongoDB Atlas:** Cloud SRV URI stored in `MONGODB_URI` on Render with a least-privilege DB user.

